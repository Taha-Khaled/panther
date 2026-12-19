using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Store.Application.Common;
using Store.Application.Common.Errors;
using Store.Application.Common.Validation;
using Store.Application.Governorates.Requests;
using Store.Application.Governorates.Responses;

namespace Store.Application.Governorates.Services;

/// <summary>
/// The delivery governorates: the list shown at checkout (public) and in the admin, and the admin's
/// shipping fee change. A fee change applies to new orders only; each order keeps its own fee.
/// </summary>
public sealed class GovernorateService(
    IAppDbContext db,
    IValidator<UpdateGovernorateRequest> updateValidator,
    ILogger<GovernorateService> logger)
{
    public async Task<IReadOnlyList<GovernorateResponse>> ListAsync(CancellationToken cancellationToken = default) =>
        await db.Governorates
            .AsNoTracking()
            .OrderBy(governorate => governorate.DisplayOrder)
            .ThenBy(governorate => governorate.Id)
            .Select(governorate => new GovernorateResponse(
                governorate.Id,
                governorate.NameEn,
                governorate.NameAr,
                governorate.ShippingFee))
            .ToListAsync(cancellationToken);

    public async Task<GovernorateResponse> UpdateShippingFeeAsync(
        int governorateId,
        UpdateGovernorateRequest request,
        CancellationToken cancellationToken = default)
    {
        await updateValidator.ValidateOrThrowAsync(request, cancellationToken);
        var governorate = await db.Governorates.SingleOrDefaultAsync(candidate => candidate.Id == governorateId, cancellationToken)
            ?? throw GovernorateNotFound();

        var oldFee = governorate.ShippingFee;
        governorate.ChangeShippingFee(request.ShippingFee!.Value);
        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Shipping fee of governorate {GovernorateId} changed from {OldFee} to {NewFee}",
            governorateId,
            oldFee,
            governorate.ShippingFee);
        return new GovernorateResponse(governorate.Id, governorate.NameEn, governorate.NameAr, governorate.ShippingFee);
    }

    private static NotFoundException GovernorateNotFound() =>
        new(ErrorCodes.GovernorateNotFound, "Governorate not found.");
}
