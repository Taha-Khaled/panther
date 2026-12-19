using Microsoft.AspNetCore.Mvc;
using Store.Application.Governorates.Responses;
using Store.Application.Governorates.Services;

namespace Store.API.Controllers;

/// <summary>The delivery governorates with their shipping fees, for checkout. Anonymous.</summary>
[ApiController]
[Route("api/governorates")]
public sealed class GovernoratesController(GovernorateService governorates) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<GovernorateResponse>> List(CancellationToken cancellationToken) =>
        governorates.ListAsync(cancellationToken);
}
