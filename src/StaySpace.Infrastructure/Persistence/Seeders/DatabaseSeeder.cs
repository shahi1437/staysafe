using Microsoft.EntityFrameworkCore;
using StaySpace.Domain.Entities.Bookings;
using StaySpace.Domain.Entities.Finances;
using StaySpace.Domain.Entities.Identity;
using StaySpace.Domain.Entities.Maintenance;
using StaySpace.Domain.Entities.Properties;
using StaySpace.Domain.Entities.Subscriptions;
using StaySpace.Domain.Enums;
using StaySpace.Infrastructure.Services;

namespace StaySpace.Infrastructure.Persistence.Seeders;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(StaySpaceDbContext context)
    {
        // 1. Subscription Plans
        if (!await context.SubscriptionPlans.AnyAsync())
        {
            context.SubscriptionPlans.AddRange(
                new SubscriptionPlan { Name = "Free Tier", MaxProperties = 1, MaxRooms = 5, MonthlyPrice = 0, PlatformCommissionPct = 5.0m, IsActive = true },
                new SubscriptionPlan { Name = "Pro Landlord", MaxProperties = 10, MaxRooms = 50, MonthlyPrice = 1999, PlatformCommissionPct = 3.0m, IsActive = true },
                new SubscriptionPlan { Name = "Enterprise SaaS", MaxProperties = 50, MaxRooms = 300, MonthlyPrice = 4999, PlatformCommissionPct = 1.5m, IsActive = true }
            );
            await context.SaveChangesAsync();
        }

        // 2. Amenities
        if (!await context.Amenities.AnyAsync())
        {
            context.Amenities.AddRange(
                new Amenity { Name = "WiFi", Icon = "Wifi", Category = "Connectivity" },
                new Amenity { Name = "Generator", Icon = "Zap", Category = "Power" },
                new Amenity { Name = "AC", Icon = "Wind", Category = "Comfort" },
                new Amenity { Name = "Meal", Icon = "ChefHat", Category = "Food" },
                new Amenity { Name = "CCTV", Icon = "ShieldCheck", Category = "Security" },
                new Amenity { Name = "Lift", Icon = "DoorOpen", Category = "Facility" },
                new Amenity { Name = "Attached Bath", Icon = "Bath", Category = "Comfort" },
                new Amenity { Name = "Balcony", Icon = "Sun", Category = "Comfort" },
                new Amenity { Name = "Parking", Icon = "Car", Category = "Facility" },
                new Amenity { Name = "Daily Cleaning", Icon = "Sparkles", Category = "Service" }
            );
            await context.SaveChangesAsync();
        }

        // 3. User Accounts
        if (!await context.Users.AnyAsync())
        {
            var admin = new ApplicationUser
            {
                FullName = "Super Administrator",
                Email = "admin@stayspace.com",
                Phone = "01700-000001",
                PasswordHash = AuthService.HashPassword("Admin@12345"),
                Role = UserRole.SuperAdmin,
                IsVerified = true,
                IsActive = true
            };

            var owner1 = new ApplicationUser
            {
                FullName = "Karim Uddin",
                Email = "karim@stayspace.com",
                Phone = "01711-112233",
                PasswordHash = AuthService.HashPassword("Owner@12345"),
                Role = UserRole.Owner,
                IsVerified = true,
                IsActive = true,
                KycDocument = new OwnerKycDocument
                {
                    BusinessName = "Karim Accommodation & Mess",
                    NidNumber = "19882691234567890",
                    VerificationStatus = "Verified",
                    VerifiedAt = DateTime.UtcNow
                }
            };

            var owner2 = new ApplicationUser
            {
                FullName = "Hasan Mahmud",
                Email = "hasan@stayspace.com",
                Phone = "01811-223344",
                PasswordHash = AuthService.HashPassword("Owner@12345"),
                Role = UserRole.Owner,
                IsVerified = true,
                IsActive = true,
                KycDocument = new OwnerKycDocument
                {
                    BusinessName = "Hasan Student Living",
                    NidNumber = "19842691234567891",
                    VerificationStatus = "Pending"
                }
            };

            var tenant1 = new ApplicationUser
            {
                FullName = "Shahidur Rahman Shahi",
                Email = "shahi@diu.edu.bd",
                Phone = "01933-445566",
                PasswordHash = AuthService.HashPassword("Tenant@12345"),
                Role = UserRole.Tenant,
                IsVerified = true,
                IsActive = true
            };

            var tenant2 = new ApplicationUser
            {
                FullName = "Mahmudul Hasan",
                Email = "mahmud@diu.edu.bd",
                Phone = "01712-345678",
                PasswordHash = AuthService.HashPassword("Tenant@12345"),
                Role = UserRole.Tenant,
                IsVerified = true,
                IsActive = true
            };

            var seeker = new ApplicationUser
            {
                FullName = "Tanvir Hossain",
                Email = "tanvir@diu.edu.bd",
                Phone = "01711-223344",
                PasswordHash = AuthService.HashPassword("Seeker@12345"),
                Role = UserRole.Seeker,
                IsVerified = true,
                IsActive = true
            };

            context.Users.AddRange(admin, owner1, owner2, tenant1, tenant2, seeker);
            await context.SaveChangesAsync();

            // 4. Properties & Granular Room/Seat Hierarchy
            var allAmenities = await context.Amenities.ToListAsync();

            // Property 1: Dhanmondi Hostel
            var prop1 = new Property
            {
                Owner = owner1,
                Title = "Dhanmondi Executive Boys Hostel & Mess",
                Description = "Premier student accommodation located right beside Dhanmondi Road 8. Walking distance from DIU, State University, and City College. Includes 100Mbps fiber internet, full IPS generator backup, 3-times hygienic meal service, and 24/7 CCTV.",
                PropertyType = PropertyType.Hostel,
                GenderTarget = GenderTarget.Male,
                RentalTarget = RentalTarget.PerSeat,
                Address = "House 15, Road 8/A",
                Area = "Dhanmondi",
                City = "Dhaka",
                BaseRent = 6500,
                CoverImageUrl = "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };

            foreach (var am in allAmenities.Take(6))
            {
                prop1.PropertyAmenities.Add(new PropertyAmenity { Property = prop1, Amenity = am });
            }

            var building1 = new Building { Property = prop1, BuildingName = "Main Hostel Block", TotalFloors = 3 };
            prop1.Buildings.Add(building1);

            // Room 101 (3 beds)
            var r101 = new Room { Property = prop1, Building = building1, RoomNumber = "101", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 6000, MaxCapacity = 3, AttachedBath = false };
            r101.Seats.Add(new Seat { SeatLabel = "Bed A (Window)", SeatRent = 6500, Status = SeatStatus.Occupied, CurrentTenant = tenant2 });
            r101.Seats.Add(new Seat { SeatLabel = "Bed B (Middle)", SeatRent = 6000, Status = SeatStatus.Available });
            r101.Seats.Add(new Seat { SeatLabel = "Bed C (Door)", SeatRent = 6000, Status = SeatStatus.Available });
            prop1.Rooms.Add(r101);

            // Room 204 (4 beds - where Shahi stays)
            var r204 = new Room { Property = prop1, Building = building1, RoomNumber = "204", FloorNumber = 2, RentalTarget = RentalTarget.PerSeat, BaseRent = 6500, MaxCapacity = 4, AttachedBath = true, Balcony = true };
            var seatA = new Seat { SeatLabel = "Bed A", SeatRent = 6500, Status = SeatStatus.Occupied, CurrentTenant = tenant1 };
            r204.Seats.Add(seatA);
            r204.Seats.Add(new Seat { SeatLabel = "Bed B", SeatRent = 6500, Status = SeatStatus.Occupied });
            r204.Seats.Add(new Seat { SeatLabel = "Bed C", SeatRent = 6500, Status = SeatStatus.Available });
            r204.Seats.Add(new Seat { SeatLabel = "Bed D", SeatRent = 6000, Status = SeatStatus.Maintenance });
            prop1.Rooms.Add(r204);

            // Property 2: Bashundhara Girls Residence
            var prop2 = new Property
            {
                Owner = owner2,
                Title = "Bashundhara Girls Academic Residence",
                Description = "Secure girls hostel in Block C, Bashundhara R/A. Walking distance from North South University (NSU) and Independent University (IUB). Modern furnished rooms with study desks and high security.",
                PropertyType = PropertyType.Hostel,
                GenderTarget = GenderTarget.Female,
                RentalTarget = RentalTarget.PerSeat,
                Address = "Road 4, Block C",
                Area = "Bashundhara R/A",
                City = "Dhaka",
                BaseRent = 7200,
                CoverImageUrl = "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };

            foreach (var am in allAmenities.Where(a => a.Name is "WiFi" or "AC" or "CCTV" or "Meal" or "Attached Bath"))
            {
                prop2.PropertyAmenities.Add(new PropertyAmenity { Property = prop2, Amenity = am });
            }

            var r301 = new Room { Property = prop2, RoomNumber = "301", FloorNumber = 3, RentalTarget = RentalTarget.PerSeat, BaseRent = 7200, MaxCapacity = 2, AttachedBath = true };
            r301.Seats.Add(new Seat { SeatLabel = "Corner Bed", SeatRent = 7200, Status = SeatStatus.Available });
            r301.Seats.Add(new Seat { SeatLabel = "Balcony Bed", SeatRent = 7500, Status = SeatStatus.Available });
            prop2.Rooms.Add(r301);

            // Property 3: Mirpur Mess
            var prop3 = new Property
            {
                Owner = owner1,
                Title = "Mirpur-2 Executive Bachelor Mess",
                Description = "Clean, affordable bachelor mess right beside Mirpur Section 2 Sony Square. Ideal for university students and young professionals. Calm study atmosphere.",
                PropertyType = PropertyType.Mess,
                GenderTarget = GenderTarget.Male,
                RentalTarget = RentalTarget.PerSeat,
                Address = "Plot 42, Block D, Section 2",
                Area = "Mirpur",
                City = "Dhaka",
                BaseRent = 5200,
                CoverImageUrl = "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var r102 = new Room { Property = prop3, RoomNumber = "102", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 5200, MaxCapacity = 2 };
            r102.Seats.Add(new Seat { SeatLabel = "Single Bed 1", SeatRent = 5200, Status = SeatStatus.Available });
            r102.Seats.Add(new Seat { SeatLabel = "Single Bed 2", SeatRent = 5200, Status = SeatStatus.Available });
            prop3.Rooms.Add(r102);

            // Property 4: Uttara Family Apartment
            var prop4 = new Property
            {
                Owner = owner1,
                Title = "Uttara Sector 7 Premium 3-BHK Flat",
                Description = "Spacious 1600 sqft residential flat available for family. Features 3 bedrooms, 3 bathrooms, wide balcony, modern kitchen cabinets, elevator, and car parking space.",
                PropertyType = PropertyType.Apartment,
                GenderTarget = GenderTarget.Family,
                RentalTarget = RentalTarget.WholeFlat,
                Address = "Sector 7, Road 12",
                Area = "Uttara",
                City = "Dhaka",
                BaseRent = 38000,
                CoverImageUrl = "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rFlat = new Room { Property = prop4, RoomNumber = "Flat 4A", FloorNumber = 4, RentalTarget = RentalTarget.WholeFlat, BaseRent = 38000, MaxCapacity = 6 };
            rFlat.Seats.Add(new Seat { SeatLabel = "Entire Unit", SeatRent = 38000, Status = SeatStatus.Available });
            prop4.Rooms.Add(rFlat);

            context.Properties.AddRange(prop1, prop2, prop3, prop4);
            await context.SaveChangesAsync();

            // 5. Active Tenancy, Agreement & Invoices for Shahidur Rahman Shahi
            var booking = new Booking
            {
                Seeker = tenant1,
                Property = prop1,
                Room = r204,
                Seat = seatA,
                MoveInDate = new DateTime(2026, 1, 1),
                BookingFee = 2000,
                MonthlyRent = 6500,
                Status = BookingStatus.CheckedIn
            };
            context.Bookings.Add(booking);
            await context.SaveChangesAsync();

            var agreement = new RentalAgreement
            {
                Booking = booking,
                Tenant = tenant1,
                Owner = owner1,
                AgreementNumber = "AGR-2026-0001",
                MonthlyRent = 6500,
                SecurityDeposit = 10000,
                StartDate = new DateTime(2026, 1, 1),
                EndDate = new DateTime(2026, 12, 31),
                IsSigned = true,
                SignedAt = new DateTime(2025, 12, 28),
                TermsAndConditions = "1. Rent due by 5th. 2. 30 days notice required. 3. Deposit refundable on move-out."
            };
            context.RentalAgreements.Add(agreement);

            // Invoices
            var inv1 = new Invoice
            {
                Tenant = tenant1,
                Property = prop1,
                Month = 10,
                Year = 2026,
                RentAmount = 6000,
                UtilityAmount = 500,
                PreviousDue = 0,
                TotalAmount = 6500,
                Status = InvoiceStatus.Pending,
                DueDate = new DateTime(2026, 11, 5)
            };

            var inv2 = new Invoice
            {
                Tenant = tenant1,
                Property = prop1,
                Month = 9,
                Year = 2026,
                RentAmount = 6000,
                UtilityAmount = 500,
                PreviousDue = 0,
                TotalAmount = 6500,
                Status = InvoiceStatus.Paid,
                DueDate = new DateTime(2026, 10, 5),
                PaidAt = new DateTime(2026, 10, 3),
                PaymentMethod = PaymentMethod.bKash
            };

            context.Invoices.AddRange(inv1, inv2);

            // 6. Maintenance Complaint
            var complaint = new Complaint
            {
                Tenant = tenant1,
                Property = prop1,
                Category = "Plumbing",
                Title = "Bathroom tap leaking continuously",
                Description = "The cold water tap in Room 204 bathroom has been leaking for 3 days and needs gasket replacement.",
                Status = ComplaintStatus.InProgress
            };
            context.Complaints.Add(complaint);

            await context.SaveChangesAsync();
        }
    }
}

