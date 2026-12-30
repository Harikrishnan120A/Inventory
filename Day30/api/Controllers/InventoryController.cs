using api.Data;
using api.DTOs;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace api.Controllers;

[ApiController]
[Route("api/inventory")]
public sealed class InventoryController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<InventoryProductDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<InventoryProductDto>>> GetAll(CancellationToken cancellationToken)
    {
        var inventory = await dbContext.Products
            .AsNoTracking()
            .Where(product => product.IsActive)
            .OrderBy(product => product.Id)
            .Select(product => new InventoryProductDto(product.Id, product.Name, product.Stock))
            .ToListAsync(cancellationToken);

        return Ok(inventory);
    }

    [HttpGet("{productId:int}")]
    [ProducesResponseType<InventoryProductDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<InventoryProductDto>> GetByProductId(
        int productId,
        CancellationToken cancellationToken)
    {
        var inventory = await dbContext.Products
            .AsNoTracking()
            .Where(product => product.Id == productId && product.IsActive)
            .Select(product => new InventoryProductDto(product.Id, product.Name, product.Stock))
            .SingleOrDefaultAsync(cancellationToken);

        return inventory is null ? NotFound() : Ok(inventory);
    }

    [HttpGet("low-stock")]
    [ProducesResponseType<IReadOnlyList<InventoryProductDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<IReadOnlyList<InventoryProductDto>>> GetLowStock(
        CancellationToken cancellationToken,
        [FromQuery, Range(0, int.MaxValue)] int threshold = 10)
    {
        var inventory = await dbContext.Products
            .AsNoTracking()
            .Where(product => product.IsActive && product.Stock <= threshold)
            .OrderBy(product => product.Stock)
            .ThenBy(product => product.Id)
            .Select(product => new InventoryProductDto(product.Id, product.Name, product.Stock))
            .ToListAsync(cancellationToken);

        return Ok(inventory);
    }
}
