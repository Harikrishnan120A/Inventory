using api.Data;
using api.DTOs;
using api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class CategoriesController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CategoryResponse>>> GetAll(CancellationToken cancellationToken)
    {
        var categories = await dbContext.Categories
            .AsNoTracking()
            .OrderBy(category => category.Id)
            .Select(category => new CategoryResponse(category.Id, category.Name, category.Description))
            .ToListAsync(cancellationToken);

        return Ok(categories);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CategoryResponse>> GetById(int id, CancellationToken cancellationToken)
    {
        if (id < 1)
        {
            return BadRequest(InvalidId());
        }

        var category = await dbContext.Categories
            .AsNoTracking()
            .Where(category => category.Id == id)
            .Select(category => new CategoryResponse(category.Id, category.Name, category.Description))
            .SingleOrDefaultAsync(cancellationToken);

        return category is null ? NotFound() : Ok(category);
    }

    [HttpPost]
    public async Task<ActionResult<CategoryResponse>> Create(
        CreateCategoryRequest request,
        CancellationToken cancellationToken)
    {
        var name = request.Name.Trim();
        if (name.Length == 0)
        {
            return BadRequest(InvalidName());
        }

        if (await dbContext.Categories.AnyAsync(category => category.Name == name, cancellationToken))
        {
            return Conflict(DuplicateName());
        }

        var category = new Category
        {
            Name = name,
            Description = request.Description?.Trim(),
        };
        dbContext.Categories.Add(category);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (IsUniqueConstraintViolation(exception))
        {
            return Conflict(DuplicateName());
        }

        var response = new CategoryResponse(category.Id, category.Name, category.Description);
        return CreatedAtAction(nameof(GetById), new { id = category.Id }, response);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<CategoryResponse>> Update(
        int id,
        UpdateCategoryRequest request,
        CancellationToken cancellationToken)
    {
        if (id < 1)
        {
            return BadRequest(InvalidId());
        }

        var name = request.Name.Trim();
        if (name.Length == 0)
        {
            return BadRequest(InvalidName());
        }

        var category = await dbContext.Categories.SingleOrDefaultAsync(
            category => category.Id == id,
            cancellationToken);
        if (category is null)
        {
            return NotFound();
        }

        if (await dbContext.Categories.AnyAsync(
                existing => existing.Id != id && existing.Name == name,
                cancellationToken))
        {
            return Conflict(DuplicateName());
        }

        category.Name = name;
        category.Description = request.Description?.Trim();

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (IsUniqueConstraintViolation(exception))
        {
            return Conflict(DuplicateName());
        }

        return Ok(new CategoryResponse(category.Id, category.Name, category.Description));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        if (id < 1)
        {
            return BadRequest(InvalidId());
        }

        var category = await dbContext.Categories
            .SingleOrDefaultAsync(category => category.Id == id, cancellationToken);
        if (category is null)
        {
            return NotFound();
        }

        if (await dbContext.Products.AnyAsync(product => product.CategoryId == id, cancellationToken))
        {
            return Conflict(new ProblemDetails
            {
                Detail = "This category is assigned to one or more products and cannot be deleted.",
                Status = StatusCodes.Status409Conflict,
                Title = "Category is in use",
            });
        }

        dbContext.Categories.Remove(category);
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private static bool IsUniqueConstraintViolation(DbUpdateException exception)
    {
        return exception.InnerException is PostgresException
        {
            SqlState: PostgresErrorCodes.UniqueViolation,
        };
    }

    private static ProblemDetails InvalidId() => new()
    {
        Detail = "The category ID must be a positive integer.",
        Status = StatusCodes.Status400BadRequest,
        Title = "Invalid category ID",
    };

    private static ProblemDetails InvalidName() => new()
    {
        Detail = "The category name cannot be empty or whitespace.",
        Status = StatusCodes.Status400BadRequest,
        Title = "Invalid category name",
    };

    private static ProblemDetails DuplicateName() => new()
    {
        Detail = "A category with this name already exists.",
        Status = StatusCodes.Status409Conflict,
        Title = "Duplicate category name",
    };
}
