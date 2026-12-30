namespace api.Models;

public sealed class InventoryRecord
{
    public int Id { get; set; }

    public int ProductId { get; set; }

    public Product Product { get; set; } = null!;

    public int? PurchaseId { get; set; }

    public Purchase? Purchase { get; set; }

    public int? SaleId { get; set; }

    public Sale? Sale { get; set; }

    public string MovementType { get; set; } = string.Empty;

    public int QuantityChange { get; set; }

    public int BalanceAfter { get; set; }

    public string? Notes { get; set; }

    public DateTime RecordedAt { get; set; } = DateTime.UtcNow;
}
