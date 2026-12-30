namespace api.Models;

public sealed class Sale
{
    public int Id { get; set; }

    public int ProductId { get; set; }

    public Product Product { get; set; } = null!;

    public int Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public string? Customer { get; set; }

    public DateTime SaleDate { get; set; } = DateTime.UtcNow;

    public InventoryRecord? InventoryRecord { get; set; }
}
