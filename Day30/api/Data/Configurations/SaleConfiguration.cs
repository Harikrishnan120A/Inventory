using api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Data.Configurations;

public sealed class SaleConfiguration : IEntityTypeConfiguration<Sale>
{
    public void Configure(EntityTypeBuilder<Sale> builder)
    {
        builder.ToTable("Sales", table =>
        {
            table.HasCheckConstraint("CK_Sales_Quantity_Positive", "\"Quantity\" > 0");
            table.HasCheckConstraint("CK_Sales_UnitPrice_Positive", "\"UnitPrice\" > 0");
        });

        builder.HasKey(sale => sale.Id);
        builder.Property(sale => sale.UnitPrice).HasPrecision(12, 2);
        builder.Property(sale => sale.Customer).HasMaxLength(120);
        builder.Property(sale => sale.SaleDate)
            .HasColumnName("SoldAt")
            .HasColumnType("timestamp with time zone");
        builder.HasOne(sale => sale.Product)
            .WithMany(product => product.Sales)
            .HasForeignKey(sale => sale.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(sale => new { sale.ProductId, sale.SaleDate })
            .HasDatabaseName("IX_Sales_ProductId_SoldAt");
    }
}
