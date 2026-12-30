namespace api.Models;

public sealed class Purchase
{
    public int Id { get; set; }

    public int ProductId { get; set; }

    public Product Product { get; set; } = null!;

    public int Quantity { get; set; }

    public decimal UnitCost { get; set; }

    public string? Supplier { get; set; }

    public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;

    public InventoryRecord? InventoryRecord { get; set; }
}
