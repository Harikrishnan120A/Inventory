using api.Data;
using api.DTOs;
using api.Models;
using api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class ProductsController(AppDbContext dbContext, ProductRowLock productRowLock) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ProductPageResponse>> GetAll(
        CancellationToken cancellationToken,
        [FromQuery, Range(1, int.MaxValue)] int page = 1,
        [FromQuery, Range(1, int.MaxValue)] int pageSize = 10)
    {
        var offset = ((long)page - 1) * pageSize;
        if (offset > int.MaxValue)
        {
            return BadRequest(new ProblemDetails
            {
                Detail = "The requested page and page size exceed the supported range.",
                Status = StatusCodes.Status400BadRequest,
                Title = "Invalid pagination values",
            });
        }

        var query = dbContext.Products
            .AsNoTracking()
            .Where(product => product.IsActive);
        var totalCount = await query.CountAsync(cancellationToken);
        var products = await query
            .Include(product => product.Category)
            .OrderBy(product => product.Id)
            .Skip((int)offset)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var response = products.Select(ToResponse).ToList();
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);
        return Ok(new ProductPageResponse(response, totalCount, page, pageSize, totalPages));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ProductResponse>> GetById(int id, CancellationToken cancellationToken)
    {
        if (id < 1)
        {
            return BadRequest(new ProblemDetails
            {
                Detail = "The product ID must be a positive integer.",
                Status = StatusCodes.Status400BadRequest,
                Title = "Invalid product ID",
            });
        }

        var product = await dbContext.Products
            .AsNoTracking()
            .Include(product => product.Category)
            .Where(product => product.Id == id && product.IsActive)
            .SingleOrDefaultAsync(cancellationToken);

        return product is null ? NotFound() : Ok(ToResponse(product));
    }

    [HttpPost]
    public async Task<ActionResult<ProductResponse>> Create(
        CreateProductRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest(new ProblemDetails
            {
                Detail = "The product name cannot be empty or whitespace.",
                Status = StatusCodes.Status400BadRequest,
                Title = "Invalid product name",
            });
        }

        if (!await dbContext.Categories.AnyAsync(category => category.Id == request.CategoryId, cancellationToken))
        {
            return BadRequest(new ProblemDetails { Detail = "The selected category does not exist." });
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var product = new Product
        {
            Name = request.Name.Trim(),
            Price = request.Price,
            Stock = request.Stock,
            CategoryId = request.CategoryId,
        };
        dbContext.Products.Add(product);
        await dbContext.SaveChangesAsync(cancellationToken);

        if (product.Stock > 0)
        {
            dbContext.InventoryRecords.Add(new InventoryRecord
            {
                ProductId = product.Id,
                MovementType = "Adjustment",
                QuantityChange = product.Stock,
                BalanceAfter = product.Stock,
                Notes = "Opening stock set when product was created",
            });
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        await transaction.CommitAsync(cancellationToken);
        var response = await CreateResponseAsync(product.Id, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = product.Id }, response);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ProductResponse>> Update(
        int id,
        UpdateProductRequest request,
        CancellationToken cancellationToken)
    {
        if (id < 1)
        {
            return BadRequest(new ProblemDetails
            {
                Detail = "The product ID must be a positive integer.",
                Status = StatusCodes.Status400BadRequest,
                Title = "Invalid product ID",
            });
        }

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest(new ProblemDetails
            {
                Detail = "The product name cannot be empty or whitespace.",
                Status = StatusCodes.Status400BadRequest,
                Title = "Invalid product name",
            });
        }

        if (!await dbContext.Categories.AnyAsync(category => category.Id == request.CategoryId, cancellationToken))
        {
            return BadRequest(new ProblemDetails { Detail = "The selected category does not exist." });
        }

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var product = await productRowLock.LoadForUpdateAsync(id, cancellationToken);
        if (product is null || !product.IsActive)
        {
            return NotFound();
        }

        var stockChange = (long)request.Stock - product.Stock;
        product.Name = request.Name.Trim();
        product.Price = request.Price;
        product.CategoryId = request.CategoryId;
        product.Stock = request.Stock;

        if (stockChange != 0)
        {
            dbContext.InventoryRecords.Add(new InventoryRecord
            {
                ProductId = product.Id,
                MovementType = "Adjustment",
                QuantityChange = checked((int)stockChange),
                BalanceAfter = product.Stock,
                Notes = "Stock adjusted through product update",
            });
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Ok(await CreateResponseAsync(product.Id, cancellationToken));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        if (id < 1)
        {
            return BadRequest(new ProblemDetails
            {
                Detail = "The product ID must be a positive integer.",
                Status = StatusCodes.Status400BadRequest,
                Title = "Invalid product ID",
            });
        }

        var product = await dbContext.Products
            .SingleOrDefaultAsync(product => product.Id == id && product.IsActive, cancellationToken);
        if (product is null)
        {
            return NotFound();
        }

        product.IsActive = false;
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private async Task<ProductResponse> CreateResponseAsync(int id, CancellationToken cancellationToken)
    {
        var product = await dbContext.Products
            .AsNoTracking()
            .Include(product => product.Category)
            .SingleAsync(product => product.Id == id, cancellationToken);

        return ToResponse(product);
    }

    private static ProductResponse ToResponse(Product product)
    {
        return new ProductResponse(
            product.Id,
            product.Name,
            product.Price,
            product.Stock,
            product.CategoryId,
            product.Category.Name);
    }
}
