using api.Models;
using Microsoft.EntityFrameworkCore;

namespace api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Category> Categories => Set<Category>();

    public DbSet<Product> Products => Set<Product>();

    public DbSet<Purchase> Purchases => Set<Purchase>();

    public DbSet<Sale> Sales => Set<Sale>();

    public DbSet<InventoryRecord> InventoryRecords => Set<InventoryRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
        SeedData(modelBuilder);
    }

    private static void SeedData(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Category>().HasData(
            new Category { Id = 1, Name = "Electronics", Description = "Electronic devices and accessories" },
            new Category { Id = 2, Name = "Office Supplies", Description = "Supplies for work and study" },
            new Category { Id = 3, Name = "Home & Kitchen", Description = "Useful items for home and kitchen" },
            new Category { Id = 4, Name = "Clothing", Description = "Everyday clothing and accessories" },
            new Category { Id = 5, Name = "Sports & Outdoors", Description = "Sports and outdoor equipment" });

        var createdAt = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var products = new[]
        {
            new Product { Id = 1, Name = "Wireless Mouse", Price = 799.00m, Stock = 35, CategoryId = 1, IsActive = true, CreatedAt = createdAt },
            new Product { Id = 2, Name = "USB-C Hub", Price = 1499.00m, Stock = 18, CategoryId = 1, IsActive = true, CreatedAt = createdAt },
            new Product { Id = 3, Name = "Notebook Pack", Price = 249.00m, Stock = 60, CategoryId = 2, IsActive = true, CreatedAt = createdAt },
            new Product { Id = 4, Name = "Desk Organizer", Price = 599.00m, Stock = 22, CategoryId = 2, IsActive = true, CreatedAt = createdAt },
            new Product { Id = 5, Name = "Water Bottle", Price = 399.00m, Stock = 28, CategoryId = 3, IsActive = true, CreatedAt = createdAt },
            new Product { Id = 6, Name = "Storage Containers", Price = 899.00m, Stock = 14, CategoryId = 3, IsActive = true, CreatedAt = createdAt },
            new Product { Id = 7, Name = "Cotton T-Shirt", Price = 499.00m, Stock = 40, CategoryId = 4, IsActive = true, CreatedAt = createdAt },
            new Product { Id = 8, Name = "Sports Cap", Price = 349.00m, Stock = 16, CategoryId = 4, IsActive = true, CreatedAt = createdAt },
            new Product { Id = 9, Name = "Yoga Mat", Price = 1199.00m, Stock = 12, CategoryId = 5, IsActive = true, CreatedAt = createdAt },
            new Product { Id = 10, Name = "Skipping Rope", Price = 299.00m, Stock = 25, CategoryId = 5, IsActive = true, CreatedAt = createdAt },
        };
        modelBuilder.Entity<Product>().HasData(products);
        modelBuilder.Entity<InventoryRecord>().HasData(products.Select(product => new InventoryRecord
        {
            Id = product.Id,
            ProductId = product.Id,
            MovementType = "Adjustment",
            QuantityChange = product.Stock,
            BalanceAfter = product.Stock,
            Notes = "Seeded opening balance",
            RecordedAt = createdAt,
        }));
    }
}
