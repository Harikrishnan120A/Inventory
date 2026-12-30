using api.Data;
using api.DTOs;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers;

[ApiController]
[Route("api/reports")]
public sealed class ReportsController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet("purchases-summary")]
    [ProducesResponseType<IReadOnlyList<PurchaseSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<PurchaseSummaryDto>>> GetPurchasesSummary(
        CancellationToken cancellationToken)
    {
        var summary = await dbContext.Purchases
            .AsNoTracking()
            .GroupBy(purchase => new { purchase.ProductId, purchase.Product.Name })
            .Select(group => new PurchaseSummaryDto(
                group.Key.ProductId,
                group.Key.Name,
                group.Sum(purchase => (long)purchase.Quantity),
                group.Sum(purchase => purchase.Quantity * purchase.UnitCost)))
            .OrderBy(item => item.ProductId)
            .ToListAsync(cancellationToken);

        return Ok(summary);
    }

    [HttpGet("sales-summary")]
    [ProducesResponseType<IReadOnlyList<SalesSummaryDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<SalesSummaryDto>>> GetSalesSummary(
        CancellationToken cancellationToken)
    {
        var summary = await dbContext.Sales
            .AsNoTracking()
            .GroupBy(sale => new { sale.ProductId, sale.Product.Name })
            .Select(group => new SalesSummaryDto(
                group.Key.ProductId,
                group.Key.Name,
                group.Sum(sale => (long)sale.Quantity),
                group.Sum(sale => sale.Quantity * sale.UnitPrice)))
            .OrderBy(item => item.ProductId)
            .ToListAsync(cancellationToken);

        return Ok(summary);
    }
}
