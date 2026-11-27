namespace CodaHr.Domain.Ats;

/// <summary>
/// Strict enterprise ATS hiring pipeline state machine:
/// Applied -> Screen -> Technical -> Offer -> Hired (+ Rejected exit / re-open).
/// Rejects stage skipping (e.g., Applied -> Hired), self-transitions, and regressing Hired candidates.
/// </summary>
public static class AtsStageStateMachine
{
    private static readonly IReadOnlyDictionary<AtsStage, IReadOnlyList<AtsStage>> AllowedTransitions =
        new Dictionary<AtsStage, IReadOnlyList<AtsStage>>
        {
            [AtsStage.Applied] = [AtsStage.Screen, AtsStage.Rejected],
            [AtsStage.Screen] = [AtsStage.Applied, AtsStage.Technical, AtsStage.Rejected],
            [AtsStage.Technical] = [AtsStage.Screen, AtsStage.Offer, AtsStage.Rejected],
            [AtsStage.Offer] = [AtsStage.Technical, AtsStage.Hired, AtsStage.Rejected],
            [AtsStage.Hired] = [],
            [AtsStage.Rejected] = [AtsStage.Applied]
        };

    public static IReadOnlyList<AtsStage> GetAllowedNextStages(AtsStage stage) =>
        AllowedTransitions.TryGetValue(stage, out var next) ? next : [];

    public static StageTransitionValidation Validate(AtsStage from, AtsStage to)
    {
        var allowed = GetAllowedNextStages(from);

        if (from == to)
        {
            return new StageTransitionValidation(
                IsValid: false,
                FromStage: from,
                ToStage: to,
                AllowedNextStages: allowed,
                Message: $"Candidate is already in stage '{from}'. Self-transitions are not permitted.");
        }

        if (!allowed.Contains(to))
        {
            var allowedText = allowed.Count == 0
                ? "none (terminal stage)"
                : string.Join(", ", allowed);

            return new StageTransitionValidation(
                IsValid: false,
                FromStage: from,
                ToStage: to,
                AllowedNextStages: allowed,
                Message: $"Invalid ATS stage transition from '{from}' to '{to}'. Allowed transitions: {allowedText}.");
        }

        return new StageTransitionValidation(
            IsValid: true,
            FromStage: from,
            ToStage: to,
            AllowedNextStages: GetAllowedNextStages(to),
            Message: $"Transition from '{from}' to '{to}' approved.");
    }

    public static string EvaluateBandCompliance(long offerGross, long bandMinGross, long bandMaxGross)
    {
        if (offerGross < bandMinGross) return "below_band";
        if (offerGross > bandMaxGross) return "above_band";
        return "within_band";
    }
}
