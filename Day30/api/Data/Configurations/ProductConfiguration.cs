using api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Data.Configurations;

public sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("Products", table =>
        {
            table.HasCheckConstraint("CK_Products_Price_Positive", "\"Price\" > 0");
            table.HasCheckConstraint("CK_Products_Stock_NonNegative", "\"Stock\" >= 0");
        });

        builder.HasKey(product => product.Id);
        builder.Property(product => product.Name).HasMaxLength(100).IsRequired();
        builder.Property(product => product.Price).HasPrecision(12, 2);
        builder.Property(product => product.CreatedAt).HasColumnType("timestamp with time zone");
        builder.Property(product => product.IsActive).HasDefaultValue(true);
        builder.HasOne(product => product.Category)
            .WithMany(category => category.Products)
            .HasForeignKey(product => product.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(product => product.CategoryId);
    }
}
