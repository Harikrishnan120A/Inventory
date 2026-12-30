using System.ComponentModel.DataAnnotations;

namespace api.DTOs;

public sealed record CreateProductRequest
{
    [Required]
    [StringLength(100, MinimumLength = 1)]
    public required string Name { get; init; }

    [Range(typeof(decimal), "0.01", "9999999999.99")]
    public required decimal Price { get; init; }

    [Range(0, int.MaxValue)]
    public required int Stock { get; init; }

    [Range(1, int.MaxValue)]
    public required int CategoryId { get; init; }
}

public sealed record UpdateProductRequest
{
    [Required]
    [StringLength(100, MinimumLength = 1)]
    public required string Name { get; init; }

    [Range(typeof(decimal), "0.01", "9999999999.99")]
    public required decimal Price { get; init; }

    [Range(0, int.MaxValue)]
    public required int Stock { get; init; }

    [Range(1, int.MaxValue)]
    public required int CategoryId { get; init; }
}

public sealed record ProductResponse(
    int Id,
    string Name,
    decimal Price,
    int Stock,
    int CategoryId,
    string CategoryName);

public sealed record ProductPageResponse(
    IReadOnlyList<ProductResponse> Products,
    int TotalCount,
    int Page,
    int PageSize,
    int TotalPages);

public sealed record CreateCategoryRequest
{
    [Required]
    [StringLength(80, MinimumLength = 1)]
    public required string Name { get; init; }

    [StringLength(300)]
    public string? Description { get; init; }
}

public sealed record UpdateCategoryRequest
{
    [Required]
    [StringLength(80, MinimumLength = 1)]
    public required string Name { get; init; }

    [StringLength(300)]
    public string? Description { get; init; }
}

public sealed record CategoryResponse(int Id, string Name, string? Description);
