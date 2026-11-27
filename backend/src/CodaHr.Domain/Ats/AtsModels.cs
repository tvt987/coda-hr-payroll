using System.Text.Json.Serialization;
using CodaHr.Domain.Payroll;

namespace CodaHr.Domain.Ats;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum AtsStage
{
    Applied = 0,
    Screen = 1,
    Technical = 2,
    Offer = 3,
    Hired = 4,
    Rejected = 5
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum OfferCalculationMode
{
    GrossToNet = 0,
    NetToGross = 1
}

public sealed record CandidateProfile(
    string Id,
    string FullName,
    string Role,
    string Department,
    AtsStage Stage,
    long ExpectedGross,
    long BandMinGross,
    long BandMaxGross,
    RegionCode Region,
    int Dependents);

public sealed record CandidateTransitionRequest(
    AtsStage TargetStage,
    AtsStage? CurrentStage = null,
    OfferCalculationMode OfferMode = OfferCalculationMode.GrossToNet,
    long? OfferGross = null,
    long? TargetNet = null,
    int? Dependents = null,
    RegionCode? Region = null,
    long NonTaxableAllowance = 0,
    string? Notes = null);

public sealed record StageTransitionValidation(
    bool IsValid,
    AtsStage FromStage,
    AtsStage ToStage,
    IReadOnlyList<AtsStage> AllowedNextStages,
    string Message);

public sealed record CandidateTransitionResponse(
    string CandidateId,
    string FullName,
    string Role,
    AtsStage PreviousStage,
    AtsStage CurrentStage,
    IReadOnlyList<AtsStage> AllowedNextStages,
    string BandComplianceStatus,
    PayrollCalculationResult OfferCompensation,
    DateTimeOffset TransitionedAtUtc);
