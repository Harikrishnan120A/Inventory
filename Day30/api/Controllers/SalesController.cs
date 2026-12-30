using api.Data;
using api.DTOs;
using api.Models;
using api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class SalesController(AppDbContext dbContext, ProductRowLock productRowLock) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SaleResponseDto>>> GetAll(CancellationToken cancellationToken)
    {
        var response = await dbContext.Sales
            .AsNoTracking()
            .OrderByDescending(sale => sale.SaleDate)
            .ThenByDescending(sale => sale.Id)
            .Select(sale => new SaleResponseDto(
                sale.Id,
                sale.ProductId,
                sale.Quantity,
                sale.UnitPrice,
                sale.Customer,
                sale.SaleDate,
                new SaleProductDto(
                    sale.Product.Id,
                    sale.Product.Name,
                    sale.Product.Price,
                    sale.Product.Stock)))
            .ToListAsync(cancellationToken);

        return Ok(response);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<StockMovementResponse>> GetById(int id, CancellationToken cancellationToken)
    {
        var response = await dbContext.Sales
            .AsNoTracking()
            .Where(sale => sale.Id == id)
            .Select(sale => new StockMovementResponse(
                sale.Id,
                sale.ProductId,
                sale.Quantity,
                sale.UnitPrice,
                sale.Customer,
                sale.SaleDate))
            .SingleOrDefaultAsync(cancellationToken);

        return response is null ? NotFound() : Ok(response);
    }

    [HttpPost]
    public async Task<ActionResult<SaleResponseDto>> Create(
        SaleRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Customer))
        {
            return BadRequest(new ProblemDetails { Detail = "Customer is required." });
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var product = await productRowLock.LoadForUpdateAsync(request.ProductId, cancellationToken);
        if (product is null || !product.IsActive)
        {
            return NotFound(new ProblemDetails { Detail = "The product does not exist or is inactive." });
        }

        if (request.Quantity > product.Stock)
        {
            return BadRequest(new ProblemDetails { Detail = "There is not enough stock to complete this sale." });
        }

        product.Stock -= request.Quantity;
        var sale = new Sale
        {
            ProductId = product.Id,
            Quantity = request.Quantity,
            UnitPrice = request.UnitPrice,
            Customer = request.Customer.Trim(),
        };
        dbContext.Sales.Add(sale);
        await dbContext.SaveChangesAsync(cancellationToken);

        dbContext.InventoryRecords.Add(new InventoryRecord
        {
            ProductId = product.Id,
            SaleId = sale.Id,
            MovementType = "Sale",
            QuantityChange = -request.Quantity,
            BalanceAfter = product.Stock,
        });
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        var response = new SaleResponseDto(
            sale.Id,
            sale.ProductId,
            sale.Quantity,
            sale.UnitPrice,
            sale.Customer,
            sale.SaleDate,
            new SaleProductDto(
                product.Id,
                product.Name,
                product.Price,
                product.Stock));
        return CreatedAtAction(nameof(GetById), new { id = sale.Id }, response);
    }
}
