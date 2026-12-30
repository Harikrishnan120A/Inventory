using api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Data.Configurations;

public sealed class InventoryRecordConfiguration : IEntityTypeConfiguration<InventoryRecord>
{
    public void Configure(EntityTypeBuilder<InventoryRecord> builder)
    {
        builder.ToTable("InventoryRecords", table =>
        {
            table.HasCheckConstraint("CK_InventoryRecords_Balance_NonNegative", "\"BalanceAfter\" >= 0");
            table.HasCheckConstraint(
                "CK_InventoryRecords_MovementLinks",
                """
                ("MovementType" = 'Purchase' AND "PurchaseId" IS NOT NULL AND "SaleId" IS NULL AND "QuantityChange" > 0)
                OR ("MovementType" = 'Sale' AND "PurchaseId" IS NULL AND "SaleId" IS NOT NULL AND "QuantityChange" < 0)
                OR ("MovementType" = 'Adjustment' AND "PurchaseId" IS NULL AND "SaleId" IS NULL)
                """);
        });

        builder.HasKey(record => record.Id);
        builder.Property(record => record.MovementType).HasMaxLength(20).IsRequired();
        builder.Property(record => record.Notes).HasMaxLength(300);
        builder.Property(record => record.RecordedAt).HasColumnType("timestamp with time zone");
        builder.HasOne(record => record.Product)
            .WithMany(product => product.InventoryRecords)
            .HasForeignKey(record => record.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(record => record.Purchase)
            .WithOne(purchase => purchase.InventoryRecord)
            .HasForeignKey<InventoryRecord>(record => record.PurchaseId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(record => record.Sale)
            .WithOne(sale => sale.InventoryRecord)
            .HasForeignKey<InventoryRecord>(record => record.SaleId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(record => new { record.ProductId, record.RecordedAt });
    }
}
