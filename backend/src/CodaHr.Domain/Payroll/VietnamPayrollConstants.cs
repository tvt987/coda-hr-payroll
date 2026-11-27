using System.Text.Json.Serialization;

namespace CodaHr.Domain.Payroll;

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum RegionCode
{
    I = 1,
    II = 2,
    III = 3,
    IV = 4
}

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum InsuranceMode
{
    Full = 0,
    Custom = 1
}

public sealed record PitBracket(int Level, long Min, long? Max, decimal Rate);

/// <summary>
/// Statutory constants for Vietnam Personal Income Tax Law No. 109/2025/QH15
/// and Regional Minimum Wage Decree No. 293/2025/ND-CP (effective 2026).
/// </summary>
public static class VietnamPayrollConstants
{
    public const string LawVersion = "Vietnam Law No. 109/2025/QH15 & Decree 293/2025/ND-CP";

    // 2026 Law No. 109/2025/QH15 deductions (VND / month)
    public const long SelfDeduction2026 = 15_500_000L;
    public const long DependentDeduction2026 = 6_200_000L;

    // Legacy 2025 Law deductions for side-by-side savings delta
    public const long LegacySelfDeduction2025 = 11_000_000L;
    public const long LegacyDependentDeduction2025 = 4_400_000L;

    // Statutory BHXH & BHYT monthly salary ceiling (20x reference salary = 50.6M VND)
    public const long BhxhBhytCeiling2026 = 50_600_000L;

    // Employee statutory rates (10.5% total)
    public const decimal EmployeeBhxhRate = 0.08m;
    public const decimal EmployeeBhytRate = 0.015m;
    public const decimal EmployeeBhtnRate = 0.01m;

    // Employer statutory rates (23.5% total: 21.5% mandatory insurance + 2% trade union)
    public const decimal EmployerBhxhRate = 0.175m;
    public const decimal EmployerBhytRate = 0.03m;
    public const decimal EmployerBhtnRate = 0.01m;
    public const decimal EmployerUnionFeeRate = 0.02m;

    public static long GetRegionalMinWage(RegionCode region) => region switch
    {
        RegionCode.I => 5_310_000L,
        RegionCode.II => 4_730_000L,
        RegionCode.III => 4_140_000L,
        RegionCode.IV => 3_700_000L,
        _ => throw new ArgumentOutOfRangeException(nameof(region), region, "Unsupported Vietnam wage region.")
    };

    public static long GetBhtnCeiling(RegionCode region) => GetRegionalMinWage(region) * 20L;

    // 2026 Law No. 109/2025/QH15: 5 progressive brackets (5%, 10%, 20%, 30%, 35%)
    public static IReadOnlyList<PitBracket> PitBrackets2026 { get; } =
    [
        new PitBracket(1, 0L, 10_000_000L, 0.05m),
        new PitBracket(2, 10_000_000L, 30_000_000L, 0.10m),
        new PitBracket(3, 30_000_000L, 60_000_000L, 0.20m),
        new PitBracket(4, 60_000_000L, 100_000_000L, 0.30m),
        new PitBracket(5, 100_000_000L, null, 0.35m)
    ];

    // Legacy 2025 Law: 7 progressive brackets (5% -> 35%)
    public static IReadOnlyList<PitBracket> PitBrackets2025 { get; } =
    [
        new PitBracket(1, 0L, 5_000_000L, 0.05m),
        new PitBracket(2, 5_000_000L, 10_000_000L, 0.10m),
        new PitBracket(3, 10_000_000L, 18_000_000L, 0.15m),
        new PitBracket(4, 18_000_000L, 32_000_000L, 0.20m),
        new PitBracket(5, 32_000_000L, 52_000_000L, 0.25m),
        new PitBracket(6, 52_000_000L, 80_000_000L, 0.30m),
        new PitBracket(7, 80_000_000L, null, 0.35m)
    ];
}
