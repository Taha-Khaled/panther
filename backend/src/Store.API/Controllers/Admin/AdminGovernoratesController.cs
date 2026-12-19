using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Store.API.Authorization;
using Store.Application.Governorates.Requests;
using Store.Application.Governorates.Responses;
using Store.Application.Governorates.Services;

namespace Store.API.Controllers.Admin;

/// <summary>Shipping fee per governorate. Admins only.</summary>
[ApiController]
[Route("api/admin/governorates")]
[Authorize(Policy = Policies.AdminOnly)]
public sealed class AdminGovernoratesController(GovernorateService governorates) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<GovernorateResponse>> List(CancellationToken cancellationToken) =>
        governorates.ListAsync(cancellationToken);

    [HttpPut("{id:int}")]
    public Task<GovernorateResponse> UpdateShippingFee(int id, [FromBody] UpdateGovernorateRequest request, CancellationToken cancellationToken) =>
        governorates.UpdateShippingFeeAsync(id, request, cancellationToken);
}
