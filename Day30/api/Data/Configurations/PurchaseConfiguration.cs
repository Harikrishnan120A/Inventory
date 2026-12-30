using api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Data.Configurations;

public sealed class PurchaseConfiguration : IEntityTypeConfiguration<Purchase>
{
    public void Configure(EntityTypeBuilder<Purchase> builder)
    {
        builder.ToTable("Purchases", table =>
        {
            table.HasCheckConstraint("CK_Purchases_Quantity_Positive", "\"Quantity\" > 0");
            table.HasCheckConstraint("CK_Purchases_UnitPrice_Positive", "\"UnitPrice\" > 0");
        });

        builder.HasKey(purchase => purchase.Id);
        builder.Property(purchase => purchase.UnitCost)
            .HasColumnName("UnitPrice")
            .HasPrecision(12, 2);
        builder.Property(purchase => purchase.Supplier).HasMaxLength(120);
        builder.Property(purchase => purchase.PurchaseDate)
            .HasColumnName("PurchasedAt")
            .HasColumnType("timestamp with time zone");
        builder.HasOne(purchase => purchase.Product)
            .WithMany(product => product.Purchases)
            .HasForeignKey(purchase => purchase.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(purchase => new { purchase.ProductId, purchase.PurchaseDate });
    }
}
