using Shouldly;
using Store.Domain.Entities;

namespace Store.Domain.Tests.Entities;

public class GovernorateTests
{
    [Fact]
    public void Constructor_SetsAllFields()
    {
        var governorate = new Governorate("Giza", "الجيزة", 50m, 2);

        governorate.NameEn.ShouldBe("Giza");
        governorate.NameAr.ShouldBe("الجيزة");
        governorate.ShippingFee.ShouldBe(50m);
        governorate.DisplayOrder.ShouldBe(2);
    }

    [Theory]
    [InlineData("", "الجيزة")]
    [InlineData("Giza", " ")]
    public void Constructor_BlankName_Throws(string nameEn, string nameAr)
    {
        Should.Throw<DomainException>(() => new Governorate(nameEn, nameAr, 50m, 2));
    }

    [Fact]
    public void Constructor_NegativeFee_Throws()
    {
        Should.Throw<DomainException>(() => new Governorate("Giza", "الجيزة", -0.01m, 2));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(75.5)]
    public void ChangeShippingFee_ZeroOrPositive_SetsTheFee(decimal fee)
    {
        var governorate = new Governorate("Giza", "الجيزة", 50m, 2);

        governorate.ChangeShippingFee(fee);

        governorate.ShippingFee.ShouldBe(fee);
    }

    [Fact]
    public void ChangeShippingFee_Negative_ThrowsAndKeepsTheFee()
    {
        var governorate = new Governorate("Giza", "الجيزة", 50m, 2);

        Should.Throw<DomainException>(() => governorate.ChangeShippingFee(-1m));

        governorate.ShippingFee.ShouldBe(50m);
    }
}
