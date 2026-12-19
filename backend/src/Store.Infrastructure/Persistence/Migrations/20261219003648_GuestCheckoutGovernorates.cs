using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Store.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class GuestCheckoutGovernorates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<int>(
                name: "UserId",
                table: "Orders",
                type: "int",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddColumn<int>(
                name: "GovernorateId",
                table: "Orders",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GuestAccessToken",
                table: "Orders",
                type: "varchar(64)",
                unicode: false,
                maxLength: 64,
                nullable: true,
                collation: "Latin1_General_100_BIN2");

            migrationBuilder.CreateTable(
                name: "Governorates",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    NameEn = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    NameAr = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ShippingFee = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    DisplayOrder = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Governorates", x => x.Id);
                    table.CheckConstraint("CK_Governorates_ShippingFee", "[ShippingFee] >= 0");
                });

            migrationBuilder.InsertData(
                table: "Governorates",
                columns: new[] { "Id", "DisplayOrder", "NameAr", "NameEn", "ShippingFee" },
                values: new object[,]
                {
                    { 1, 1, "القاهرة", "Cairo", 50m },
                    { 2, 2, "الجيزة", "Giza", 50m },
                    { 3, 3, "الإسكندرية", "Alexandria", 50m },
                    { 4, 4, "القليوبية", "Qalyubia", 50m },
                    { 5, 5, "الشرقية", "Sharqia", 50m },
                    { 6, 6, "الدقهلية", "Dakahlia", 50m },
                    { 7, 7, "الغربية", "Gharbia", 50m },
                    { 8, 8, "المنوفية", "Monufia", 50m },
                    { 9, 9, "البحيرة", "Beheira", 50m },
                    { 10, 10, "كفر الشيخ", "Kafr El Sheikh", 50m },
                    { 11, 11, "دمياط", "Damietta", 50m },
                    { 12, 12, "بورسعيد", "Port Said", 50m },
                    { 13, 13, "الإسماعيلية", "Ismailia", 50m },
                    { 14, 14, "السويس", "Suez", 50m },
                    { 15, 15, "الفيوم", "Faiyum", 50m },
                    { 16, 16, "بني سويف", "Beni Suef", 50m },
                    { 17, 17, "المنيا", "Minya", 50m },
                    { 18, 18, "أسيوط", "Asyut", 50m },
                    { 19, 19, "سوهاج", "Sohag", 50m },
                    { 20, 20, "قنا", "Qena", 50m },
                    { 21, 21, "الأقصر", "Luxor", 50m },
                    { 22, 22, "أسوان", "Aswan", 50m },
                    { 23, 23, "البحر الأحمر", "Red Sea", 50m },
                    { 24, 24, "الوادي الجديد", "New Valley", 50m },
                    { 25, 25, "مطروح", "Matrouh", 50m },
                    { 26, 26, "شمال سيناء", "North Sinai", 50m },
                    { 27, 27, "جنوب سيناء", "South Sinai", 50m }
                });

            migrationBuilder.CreateIndex(
                name: "IX_Orders_GovernorateId",
                table: "Orders",
                column: "GovernorateId");

            migrationBuilder.CreateIndex(
                name: "IX_Orders_GuestAccessToken",
                table: "Orders",
                column: "GuestAccessToken",
                unique: true,
                filter: "[GuestAccessToken] IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Orders_CustomerOrGuest",
                table: "Orders",
                sql: "([UserId] IS NOT NULL AND [GuestAccessToken] IS NULL) OR ([UserId] IS NULL AND [GuestAccessToken] IS NOT NULL)");

            migrationBuilder.CreateIndex(
                name: "IX_Governorates_NameEn",
                table: "Governorates",
                column: "NameEn",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Orders_Governorates_GovernorateId",
                table: "Orders",
                column: "GovernorateId",
                principalTable: "Governorates",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Orders_Governorates_GovernorateId",
                table: "Orders");

            migrationBuilder.DropTable(
                name: "Governorates");

            migrationBuilder.DropIndex(
                name: "IX_Orders_GovernorateId",
                table: "Orders");

            migrationBuilder.DropIndex(
                name: "IX_Orders_GuestAccessToken",
                table: "Orders");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Orders_CustomerOrGuest",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "GovernorateId",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "GuestAccessToken",
                table: "Orders");

            migrationBuilder.AlterColumn<int>(
                name: "UserId",
                table: "Orders",
                type: "int",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);
        }
    }
}
