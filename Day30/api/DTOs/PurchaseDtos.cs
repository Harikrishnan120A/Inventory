using System.ComponentModel.DataAnnotations;

namespace api.DTOs;

/// <summary>Request data for recording stock received from a supplier.</summary>
public sealed record PurchaseCreateDto
{
    [Range(1, int.MaxValue)]
    public int ProductId { get; init; }

    [Range(1, int.MaxValue)]
    public int Quantity { get; init; }

    [Range(typeof(decimal), "0.01", "9999999999.99")]
    public decimal UnitCost { get; init; }

    [Required]
    [StringLength(120, MinimumLength = 1)]
    public required string Supplier { get; init; }

    [Required]
    public DateOnly? PurchaseDate { get; init; }
}

/// <summary>Purchase details returned by the API, including the purchased product name.</summary>
public sealed record PurchaseResponseDto(
    int Id,
    int ProductId,
    string ProductName,
    int Quantity,
    decimal UnitCost,
    string? Supplier,
    DateTime PurchaseDate);
