using api.Data;
using api.DTOs;
using api.Models;
using api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class PurchasesController(AppDbContext dbContext, ProductRowLock productRowLock) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PurchaseResponseDto>>> GetAll(CancellationToken cancellationToken)
    {
        var response = await dbContext.Purchases
            .AsNoTracking()
            .OrderByDescending(purchase => purchase.PurchaseDate)
            .ThenByDescending(purchase => purchase.Id)
            .Select(purchase => new PurchaseResponseDto(
                purchase.Id,
                purchase.ProductId,
                purchase.Product.Name,
                purchase.Quantity,
                purchase.UnitCost,
                purchase.Supplier,
                purchase.PurchaseDate))
            .ToListAsync(cancellationToken);

        return Ok(response);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<PurchaseResponseDto>> GetById(int id, CancellationToken cancellationToken)
    {
        var response = await dbContext.Purchases
            .AsNoTracking()
            .Where(purchase => purchase.Id == id)
            .Select(purchase => new PurchaseResponseDto(
                purchase.Id,
                purchase.ProductId,
                purchase.Product.Name,
                purchase.Quantity,
                purchase.UnitCost,
                purchase.Supplier,
                purchase.PurchaseDate))
            .SingleOrDefaultAsync(cancellationToken);

        return response is null ? NotFound() : Ok(response);
    }

    [HttpPost]
    public async Task<ActionResult<PurchaseResponseDto>> Create(
        PurchaseCreateDto request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Supplier))
        {
            return BadRequest(new ProblemDetails { Detail = "Supplier is required." });
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var product = await productRowLock.LoadForUpdateAsync(request.ProductId, cancellationToken);
        if (product is null || !product.IsActive)
        {
            return NotFound(new ProblemDetails { Detail = "The product does not exist or is inactive." });
        }

        var newBalance = (long)product.Stock + request.Quantity;
        if (newBalance > int.MaxValue)
        {
            return BadRequest(new ProblemDetails { Detail = "The purchase would exceed the maximum supported stock." });
        }

        product.Stock = (int)newBalance;
        var purchase = new Purchase
        {
            ProductId = product.Id,
            Quantity = request.Quantity,
            UnitCost = request.UnitCost,
            Supplier = request.Supplier.Trim(),
            PurchaseDate = request.PurchaseDate!.Value.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
        };
        dbContext.Purchases.Add(purchase);
        await dbContext.SaveChangesAsync(cancellationToken);

        dbContext.InventoryRecords.Add(new InventoryRecord
        {
            ProductId = product.Id,
            PurchaseId = purchase.Id,
            MovementType = "Purchase",
            QuantityChange = request.Quantity,
            BalanceAfter = product.Stock,
        });
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        var response = new PurchaseResponseDto(
            purchase.Id,
            purchase.ProductId,
            product.Name,
            purchase.Quantity,
            purchase.UnitCost,
            purchase.Supplier,
            purchase.PurchaseDate);
        return CreatedAtAction(nameof(GetById), new { id = purchase.Id }, response);
    }
}
