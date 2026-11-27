using System.Collections.Concurrent;
using CodaHr.Domain.Ats;
using CodaHr.Domain.Payroll;

namespace CodaHr.Api.Services;

public interface ICandidateRepository
{
    IReadOnlyList<CandidateProfile> GetAll();
    CandidateProfile? GetById(string id);
    CandidateProfile Save(CandidateProfile profile);
}

public sealed class InMemoryCandidateRepository : ICandidateRepository
{
    private readonly ConcurrentDictionary<string, CandidateProfile> _store;

    public InMemoryCandidateRepository()
    {
        var seed = new CandidateProfile[]
        {
            new("cand-01", "Do Hoang Nam", "Senior .NET 8 Backend Engineer", "Engineering", AtsStage.Technical, 64_000_000L, 55_000_000L, 70_000_000L, RegionCode.I, 1),
            new("cand-02", "Ly Thanh Truc", "Staff React & TypeScript Engineer", "Engineering", AtsStage.Offer, 58_000_000L, 50_000_000L, 62_000_000L, RegionCode.I, 0),
            new("cand-03", "Phan Gia Huy", "AI / RAG Solutions Architect", "Data & AI", AtsStage.Hired, 78_000_000L, 65_000_000L, 82_000_000L, RegionCode.I, 2),
            new("cand-04", "Nguyen Thi Kim Ngan", "HRIS Product Manager", "Product", AtsStage.Screen, 52_000_000L, 42_000_000L, 50_000_000L, RegionCode.I, 1),
            new("cand-05", "Trinh Quoc Vinh", "DevOps / Kubernetes SRE", "Engineering", AtsStage.Applied, 48_000_000L, 45_000_000L, 58_000_000L, RegionCode.II, 0),
            new("cand-06", "Vu Khanh Doan", "Retail Supply Chain Analyst", "Retail Ops", AtsStage.Screen, 34_000_000L, 30_000_000L, 38_000_000L, RegionCode.I, 0),
            new("cand-07", "Chau Tan Kiet", "QA Automation Lead", "Engineering", AtsStage.Applied, 39_000_000L, 35_000_000L, 45_000_000L, RegionCode.I, 1),
            new("cand-08", "Hoang Minh Tri", "Enterprise Solutions Consultant", "Retail Ops", AtsStage.Technical, 46_000_000L, 40_000_000L, 50_000_000L, RegionCode.II, 1),
            new("cand-09", "Luong Ngoc Diep", "Compensation & Benefits Specialist", "Product", AtsStage.Hired, 36_000_000L, 32_000_000L, 40_000_000L, RegionCode.I, 0)
        };

        _store = new ConcurrentDictionary<string, CandidateProfile>(
            seed.Select(c => new KeyValuePair<string, CandidateProfile>(c.Id, c)),
            StringComparer.OrdinalIgnoreCase);
    }

    public IReadOnlyList<CandidateProfile> GetAll() =>
        _store.Values.OrderBy(c => c.Id, StringComparer.OrdinalIgnoreCase).ToList();

    public CandidateProfile? GetById(string id) =>
        _store.TryGetValue(id, out var profile) ? profile : null;

    public CandidateProfile Save(CandidateProfile profile)
    {
        _store[profile.Id] = profile;
        return profile;
    }
}
