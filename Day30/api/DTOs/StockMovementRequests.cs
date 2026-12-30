using System.ComponentModel.DataAnnotations;

namespace api.DTOs;

public sealed class SaleRequest
{
    [Range(1, int.MaxValue)]
    public int ProductId { get; init; }

    [Range(1, int.MaxValue)]
    public int Quantity { get; init; }

    [Range(typeof(decimal), "0.01", "9999999999.99")]
    public decimal UnitPrice { get; init; }

    [Required]
    [StringLength(120, MinimumLength = 1)]
    public required string Customer { get; init; }
}

public sealed record StockMovementResponse(
    int Id,
    int ProductId,
    int Quantity,
    decimal UnitPrice,
    string? Counterparty,
    DateTime OccurredAt);

public sealed record InventoryRecordResponse(
    int Id,
    int ProductId,
    string MovementType,
    int QuantityChange,
    int BalanceAfter,
    string? Notes,
    DateTime RecordedAt);
