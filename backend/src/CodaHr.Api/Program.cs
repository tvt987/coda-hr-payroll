using System.Text.Json;
using System.Text.Json.Serialization;
using CodaHr.Api.Services;
using CodaHr.Domain.Ats;
using CodaHr.Domain.Payroll;
using Microsoft.AspNetCore.Http.Json;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<JsonOptions>(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

builder.Services.AddProblemDetails();
builder.Services.AddSingleton<IVietnamPayrollEngine, VietnamPayrollEngine>();
builder.Services.AddSingleton<ICandidateRepository, InMemoryCandidateRepository>();

var app = builder.Build();

app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    await next();
});

app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    service = "CodaHr.Api",
    version = "3.0.0",
    runtime = Environment.Version.ToString(),
    lawVersion = VietnamPayrollConstants.LawVersion,
    timestampUtc = DateTimeOffset.UtcNow
}));

app.MapGet("/api/v1/payroll/constants", () => Results.Ok(new
{
    lawVersion = VietnamPayrollConstants.LawVersion,
    selfDeduction2026 = VietnamPayrollConstants.SelfDeduction2026,
    dependentDeduction2026 = VietnamPayrollConstants.DependentDeduction2026,
    legacySelfDeduction2025 = VietnamPayrollConstants.LegacySelfDeduction2025,
    legacyDependentDeduction2025 = VietnamPayrollConstants.LegacyDependentDeduction2025,
    bhxhBhytCeiling2026 = VietnamPayrollConstants.BhxhBhytCeiling2026,
    regionalMinWages = new Dictionary<string, long>
    {
        ["I"] = VietnamPayrollConstants.GetRegionalMinWage(RegionCode.I),
        ["II"] = VietnamPayrollConstants.GetRegionalMinWage(RegionCode.II),
        ["III"] = VietnamPayrollConstants.GetRegionalMinWage(RegionCode.III),
        ["IV"] = VietnamPayrollConstants.GetRegionalMinWage(RegionCode.IV)
    },
    bhtnCeilings = new Dictionary<string, long>
    {
        ["I"] = VietnamPayrollConstants.GetBhtnCeiling(RegionCode.I),
        ["II"] = VietnamPayrollConstants.GetBhtnCeiling(RegionCode.II),
        ["III"] = VietnamPayrollConstants.GetBhtnCeiling(RegionCode.III),
        ["IV"] = VietnamPayrollConstants.GetBhtnCeiling(RegionCode.IV)
    },
    pitBrackets2026 = VietnamPayrollConstants.PitBrackets2026
}));

app.MapPost("/api/v1/payroll/gross-to-net", (PayrollCalculationRequest request, IVietnamPayrollEngine engine) =>
{
    if (request.GrossSalary < 0 || request.Dependents < 0 || request.Dependents > 20 || request.NonTaxableAllowance < 0)
    {
        return Results.Problem(
            title: "Invalid payroll input",
            detail: "GrossSalary and NonTaxableAllowance must be >= 0, and Dependents must be between 0 and 20.",
            statusCode: StatusCodes.Status400BadRequest);
    }

    if (request.InsuranceMode == InsuranceMode.Custom && request.CustomInsuranceBase is < 0)
    {
        return Results.Problem(
            title: "Invalid custom insurance base",
            detail: "CustomInsuranceBase must be >= 0 when InsuranceMode is Custom.",
            statusCode: StatusCodes.Status400BadRequest);
    }

    var result = engine.CalculateGrossToNet(request);
    return Results.Ok(result);
});

app.MapPost("/api/v1/payroll/net-to-gross", (NetToGrossRequest request, IVietnamPayrollEngine engine) =>
{
    if (request.TargetNet < 0 || request.Dependents < 0 || request.Dependents > 20 || request.NonTaxableAllowance < 0)
    {
        return Results.Problem(
            title: "Invalid net-to-gross input",
            detail: "TargetNet and NonTaxableAllowance must be >= 0, and Dependents must be between 0 and 20.",
            statusCode: StatusCodes.Status400BadRequest);
    }

    if (request.InsuranceMode == InsuranceMode.Custom && request.CustomInsuranceBase is < 0)
    {
        return Results.Problem(
            title: "Invalid custom insurance base",
            detail: "CustomInsuranceBase must be >= 0 when InsuranceMode is Custom.",
            statusCode: StatusCodes.Status400BadRequest);
    }

    var result = engine.SolveNetToGross(request);
    return Results.Ok(result);
});

app.MapPost("/api/v1/payroll/batch-run", (BatchPayrollRequest request, IVietnamPayrollEngine engine) =>
{
    if (request.Employees is null || request.Employees.Count == 0)
    {
        return Results.Problem(
            title: "Empty payroll batch",
            detail: "Employees collection must contain at least one employee record.",
            statusCode: StatusCodes.Status400BadRequest);
    }

    if (request.Employees.Any(e =>
        string.IsNullOrWhiteSpace(e.EmployeeCode) ||
        string.IsNullOrWhiteSpace(e.FullName) ||
        e.GrossSalary < 0 ||
        e.Dependents < 0 ||
        e.Dependents > 20 ||
        e.NonTaxableAllowance < 0))
    {
        return Results.Problem(
            title: "Invalid employee record in batch",
            detail: "Each employee requires non-empty employeeCode & fullName, grossSalary >= 0, dependents in [0..20], and nonTaxableAllowance >= 0.",
            statusCode: StatusCodes.Status400BadRequest);
    }

    var summary = engine.RunBatchPayroll(request);
    return Results.Ok(summary);
});

app.MapGet("/api/v1/ats/candidates", (ICandidateRepository repo) => Results.Ok(repo.GetAll()));

app.MapPost("/api/v1/ats/candidates/{id}/transition", (
    string id,
    CandidateTransitionRequest request,
    ICandidateRepository repo,
    IVietnamPayrollEngine engine) =>
{
    var existing = repo.GetById(id);
    if (existing is null)
    {
        return Results.Problem(
            title: "Candidate not found",
            detail: $"No ATS candidate found with id '{id}'.",
            statusCode: StatusCodes.Status404NotFound);
    }

    var fromStage = request.CurrentStage ?? existing.Stage;
    var validation = AtsStageStateMachine.Validate(fromStage, request.TargetStage);
    if (!validation.IsValid)
    {
        return Results.Problem(
            title: "Invalid ATS stage transition",
            detail: validation.Message,
            statusCode: StatusCodes.Status400BadRequest,
            extensions: new Dictionary<string, object?>
            {
                ["candidateId"] = existing.Id,
                ["fromStage"] = fromStage.ToString(),
                ["targetStage"] = request.TargetStage.ToString(),
                ["allowedNextStages"] = validation.AllowedNextStages.Select(s => s.ToString()).ToArray()
            });
    }

    var dependents = request.Dependents ?? existing.Dependents;
    var region = request.Region ?? existing.Region;

    if (dependents < 0 || dependents > 20 || request.NonTaxableAllowance < 0)
    {
        return Results.Problem(
            title: "Invalid offer modeling parameters",
            detail: "Dependents must be between 0 and 20 and NonTaxableAllowance must be >= 0.",
            statusCode: StatusCodes.Status400BadRequest);
    }

    PayrollCalculationResult offerCompensation;
    if (request.OfferMode == OfferCalculationMode.NetToGross)
    {
        var targetNet = request.TargetNet ?? existing.ExpectedGross;
        if (targetNet < 0)
        {
            return Results.Problem(
                title: "Invalid target net salary",
                detail: "TargetNet must be >= 0.",
                statusCode: StatusCodes.Status400BadRequest);
        }

        offerCompensation = engine.SolveNetToGross(new NetToGrossRequest(
            TargetNet: targetNet,
            Dependents: dependents,
            Region: region,
            NonTaxableAllowance: request.NonTaxableAllowance));
    }
    else
    {
        var offerGross = request.OfferGross ?? existing.ExpectedGross;
        if (offerGross < 0)
        {
            return Results.Problem(
                title: "Invalid offer gross salary",
                detail: "OfferGross must be >= 0.",
                statusCode: StatusCodes.Status400BadRequest);
        }

        offerCompensation = engine.CalculateGrossToNet(new PayrollCalculationRequest(
            GrossSalary: offerGross,
            Dependents: dependents,
            Region: region,
            NonTaxableAllowance: request.NonTaxableAllowance));
    }

    var updated = existing with
    {
        Stage = request.TargetStage,
        ExpectedGross = offerCompensation.GrossSalary,
        Region = region,
        Dependents = dependents
    };
    repo.Save(updated);

    var bandStatus = AtsStageStateMachine.EvaluateBandCompliance(
        offerCompensation.GrossSalary,
        updated.BandMinGross,
        updated.BandMaxGross);

    var response = new CandidateTransitionResponse(
        CandidateId: updated.Id,
        FullName: updated.FullName,
        Role: updated.Role,
        PreviousStage: fromStage,
        CurrentStage: updated.Stage,
        AllowedNextStages: validation.AllowedNextStages,
        BandComplianceStatus: bandStatus,
        OfferCompensation: offerCompensation,
        TransitionedAtUtc: DateTimeOffset.UtcNow);

    return Results.Ok(response);
});

app.Run();

public partial class Program;
