namespace api.Models;

public sealed class Product
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public decimal Price { get; set; }

    public int Stock { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int CategoryId { get; set; }

    public Category Category { get; set; } = null!;

    public ICollection<Purchase> Purchases { get; } = new List<Purchase>();

    public ICollection<Sale> Sales { get; } = new List<Sale>();

    public ICollection<InventoryRecord> InventoryRecords { get; } = new List<InventoryRecord>();
}
