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
        // 0. Enable Row Level Security (RLS) on all public tables to eliminate UNRESTRICTED warnings in Supabase
        if (context.Database.IsNpgsql())
        {
            try
            {
                await context.Database.ExecuteSqlRawAsync(@"
                    DO $$
                    DECLARE
                        r RECORD;
                    BEGIN
                        FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
                            EXECUTE 'ALTER TABLE public.' || quote_ident(r.tablename) || ' ENABLE ROW LEVEL SECURITY;';
                        END LOOP;
                    END $$;
                ");
            }
            catch
            {
                // Ignore if not supported or permission denied
            }
        }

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

        // 3. User Accounts (Admin, Owners, Tenants, Seekers)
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
        }

        // 4. Properties, Rooms, and Seats
        if (!await context.Properties.AnyAsync())
        {
            var owner1 = await context.Users.FirstAsync(u => u.Email == "karim@stayspace.com");
            var owner2 = await context.Users.FirstAsync(u => u.Email == "hasan@stayspace.com");
            var tenant1 = await context.Users.FirstAsync(u => u.Email == "shahi@diu.edu.bd");
            var tenant2 = await context.Users.FirstAsync(u => u.Email == "mahmud@diu.edu.bd");

            // Property 1: Dhanmondi Boys Hostel
            var prop1 = new Property
            {
                Owner = owner1,
                Title = "Dhanmondi Executive Boys Hostel & Mess",
                Description = "Premier student accommodation right beside Dhanmondi Road 8. Walking distance from DIU, State University, and City College. Includes 100Mbps fiber internet, full IPS generator backup, 3-times hygienic meal service, and 24/7 CCTV.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "House 15, Road 8/A",
                Area = "Dhanmondi",
                City = "Dhaka",
                BaseRent = 6500,
                CoverImageUrl = "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };

            var r101 = new Room { Property = prop1, RoomNumber = "101", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 6000, MaxCapacity = 3 };
            var r101_seatA = new Seat { SeatLabel = "Bed A (Window)", SeatRent = 6500, Status = SeatStatus.Occupied, CurrentTenant = tenant2 };
            var r101_seatB = new Seat { SeatLabel = "Bed B (Middle)", SeatRent = 6000, Status = SeatStatus.Available };
            var r101_seatC = new Seat { SeatLabel = "Bed C (Door)", SeatRent = 6000, Status = SeatStatus.Available };
            r101.Seats.Add(r101_seatA);
            r101.Seats.Add(r101_seatB);
            r101.Seats.Add(r101_seatC);

            var r204 = new Room { Property = prop1, RoomNumber = "204", FloorNumber = 2, RentalTarget = RentalTarget.PerSeat, BaseRent = 6500, MaxCapacity = 4, AttachedBath = true, Balcony = true };
            var seatA = new Seat { SeatLabel = "Bed A", SeatRent = 6500, Status = SeatStatus.Occupied, CurrentTenant = tenant1 };
            var seatB = new Seat { SeatLabel = "Bed B", SeatRent = 6500, Status = SeatStatus.Occupied };
            var seatC = new Seat { SeatLabel = "Bed C", SeatRent = 6500, Status = SeatStatus.Available };
            var seatD = new Seat { SeatLabel = "Bed D", SeatRent = 6000, Status = SeatStatus.Maintenance };
            r204.Seats.Add(seatA);
            r204.Seats.Add(seatB);
            r204.Seats.Add(seatC);
            r204.Seats.Add(seatD);

            prop1.Rooms.Add(r101);
            prop1.Rooms.Add(r204);

            // Property 2: Bashundhara Girls Residence
            var prop2 = new Property
            {
                Owner = owner1,
                Title = "Bashundhara Girls Academic Residence",
                Description = "Secure female student residence beside NSU and IUB Gate 2. 24/7 security guard, biometric fingerprint access, daily professional room cleaning, and high-speed WiFi.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Female,
                Address = "Plot 24, Block C, Bashundhara R/A",
                Area = "Bashundhara R/A",
                City = "Dhaka",
                BaseRent = 7200,
                CoverImageUrl = "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var r301 = new Room { Property = prop2, RoomNumber = "301", FloorNumber = 3, RentalTarget = RentalTarget.PerSeat, BaseRent = 7200, MaxCapacity = 2, AttachedBath = true };
            r301.Seats.Add(new Seat { SeatLabel = "Seat 1 (Corner)", SeatRent = 7500, Status = SeatStatus.Available });
            r301.Seats.Add(new Seat { SeatLabel = "Seat 2 (Balcony side)", SeatRent = 7200, Status = SeatStatus.Available });
            prop2.Rooms.Add(r301);

            // Property 3: Mirpur Mess
            var prop3 = new Property
            {
                Owner = owner1,
                Title = "Mirpur-2 Executive Bachelor Mess",
                Description = "Affordable bachelor accommodation close to Mirpur-2 circle and Metro Rail station. Clean environment, generator backup, attached bathroom options.",
                PropertyType = PropertyType.Mess,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "House 8, Road 4, Block B",
                Area = "Mirpur",
                City = "Dhaka",
                BaseRent = 5200,
                CoverImageUrl = "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var r1A = new Room { Property = prop3, RoomNumber = "Room 1", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 5200, MaxCapacity = 2 };
            r1A.Seats.Add(new Seat { SeatLabel = "Bed 1", SeatRent = 5200, Status = SeatStatus.Available });
            r1A.Seats.Add(new Seat { SeatLabel = "Bed 2", SeatRent = 5200, Status = SeatStatus.Available });
            prop3.Rooms.Add(r1A);

            // Property 4: Uttara Family Flat
            var prop4 = new Property
            {
                Owner = owner2,
                Title = "Uttara Sector 7 Premium 3-BHK Flat",
                Description = "Spacious 1650 sqft family apartment with lift, dedicated car parking, standby generator, and 24/7 security guard. Walking distance to Sector 7 park and market.",
                PropertyType = PropertyType.Apartment,
                RentalTarget = RentalTarget.WholeFlat,
                GenderTarget = GenderTarget.Family,
                Address = "House 42, Road 18, Sector 7",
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
        }

        // 4b. Nationwide Expansion Properties (Savar/DIU, Rajshahi/RU, Chattogram/CU, Sylhet/SUST)
        if (!await context.Properties.AnyAsync(p => p.City == "Rajshahi"))
        {
            var owner1 = await context.Users.FirstAsync(u => u.Email == "karim@stayspace.com");
            var owner2 = await context.Users.FirstAsync(u => u.Email == "hasan@stayspace.com");

            // Property 5: Savar / Ashulia (DIU Permanent Campus)
            var prop5 = new Property
            {
                Owner = owner1,
                Title = "Daffodil Smart City Executive Boys Residency",
                Description = "Modern student accommodation just 3 minutes walking distance from Daffodil International University (DIU) Permanent Campus Gate. Includes high-speed Wi-Fi, 3-times fresh meal plan, and study lounge.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "Daffodil Road, Dattapara, Ashulia",
                Area = "Ashulia / Savar",
                City = "Savar",
                BaseRent = 5500,
                CoverImageUrl = "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rDiu1 = new Room { Property = prop5, RoomNumber = "Room 101", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 5500, MaxCapacity = 3 };
            rDiu1.Seats.Add(new Seat { SeatLabel = "Bed A (Window)", SeatRent = 5500, Status = SeatStatus.Available });
            rDiu1.Seats.Add(new Seat { SeatLabel = "Bed B", SeatRent = 5500, Status = SeatStatus.Available });
            rDiu1.Seats.Add(new Seat { SeatLabel = "Bed C", SeatRent = 5500, Status = SeatStatus.Available });
            prop5.Rooms.Add(rDiu1);

            // Property 6: Rajshahi University (RU)
            var prop6 = new Property
            {
                Owner = owner2,
                Title = "Rajshahi University Scholar Residency & Mess",
                Description = "Located right at Binodpur Gate beside Rajshahi University (RU) Campus. Ideal for RU & RUET students. High-speed broadband, quiet academic environment, clean dining.",
                PropertyType = PropertyType.Mess,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "Plot 12, Binodpur Bazar Road",
                Area = "Binodpur",
                City = "Rajshahi",
                BaseRent = 4200,
                CoverImageUrl = "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rRu1 = new Room { Property = prop6, RoomNumber = "Unit 201", FloorNumber = 2, RentalTarget = RentalTarget.PerSeat, BaseRent = 4200, MaxCapacity = 2 };
            rRu1.Seats.Add(new Seat { SeatLabel = "Bed 1", SeatRent = 4200, Status = SeatStatus.Available });
            rRu1.Seats.Add(new Seat { SeatLabel = "Bed 2", SeatRent = 4200, Status = SeatStatus.Available });
            prop6.Rooms.Add(rRu1);

            // Property 7: Chattogram (2 No Gate / GEC)
            var prop7 = new Property
            {
                Owner = owner1,
                Title = "Chattogram Academic Heights Student Living",
                Description = "Prime location beside GEC circle and 2 No Gate. Direct shuttle connectivity to Chittagong University (CU) and 5 minutes from Chittagong Medical College.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Male,
                Address = "House 18, Road 2, Nasirabad",
                Area = "2 No Gate / GEC",
                City = "Chattogram",
                BaseRent = 5800,
                CoverImageUrl = "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rCtg1 = new Room { Property = prop7, RoomNumber = "Room 302", FloorNumber = 3, RentalTarget = RentalTarget.PerSeat, BaseRent = 5800, MaxCapacity = 2 };
            rCtg1.Seats.Add(new Seat { SeatLabel = "Seat A", SeatRent = 5800, Status = SeatStatus.Available });
            rCtg1.Seats.Add(new Seat { SeatLabel = "Seat B", SeatRent = 5800, Status = SeatStatus.Available });
            prop7.Rooms.Add(rCtg1);

            // Property 8: Sylhet (SUST Main Gate)
            var prop8 = new Property
            {
                Owner = owner2,
                Title = "Sylhet Surma Valley Academic Hostel",
                Description = "Situated right opposite Shahjalal University of Science & Technology (SUST) Main Gate in Akhalia. 24/7 generator backup, high-speed WiFi, attached bathroom.",
                PropertyType = PropertyType.Hostel,
                RentalTarget = RentalTarget.PerSeat,
                GenderTarget = GenderTarget.Female,
                Address = "Akhalia Ghat Road",
                Area = "Akhalia",
                City = "Sylhet",
                BaseRent = 5000,
                CoverImageUrl = "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=70",
                IsApproved = true,
                IsActive = true,
                IsVerified = true
            };
            var rSyl1 = new Room { Property = prop8, RoomNumber = "Room 105", FloorNumber = 1, RentalTarget = RentalTarget.PerSeat, BaseRent = 5000, MaxCapacity = 2 };
            rSyl1.Seats.Add(new Seat { SeatLabel = "Bed 1", SeatRent = 5000, Status = SeatStatus.Available });
            rSyl1.Seats.Add(new Seat { SeatLabel = "Bed 2", SeatRent = 5000, Status = SeatStatus.Available });
            prop8.Rooms.Add(rSyl1);

            context.Properties.AddRange(prop5, prop6, prop7, prop8);
            await context.SaveChangesAsync();
        }

        // 5. Active Bookings, Digital Rental Agreements, Invoices & Complaints
        if (!await context.Bookings.AnyAsync())
        {
            var tenant1 = await context.Users.FirstAsync(u => u.Email == "shahi@diu.edu.bd");
            var tenant2 = await context.Users.FirstAsync(u => u.Email == "mahmud@diu.edu.bd");
            var seeker = await context.Users.FirstAsync(u => u.Email == "tanvir@diu.edu.bd");
            var owner1 = await context.Users.FirstAsync(u => u.Email == "karim@stayspace.com");

            var prop1 = await context.Properties
                .Include(p => p.Rooms).ThenInclude(r => r.Seats)
                .FirstAsync(p => p.Title.Contains("Dhanmondi"));

            var r204 = prop1.Rooms.First(r => r.RoomNumber == "204");
            var seatA = r204.Seats.First(s => s.SeatLabel == "Bed A");

            var r101 = prop1.Rooms.First(r => r.RoomNumber == "101");
            var r101_seatA = r101.Seats.First(s => s.SeatLabel.Contains("Bed A"));
            var r101_seatC = r101.Seats.First(s => s.SeatLabel.Contains("Bed C"));

            // A) Active Tenancy 1: Shahidur Rahman Shahi (Tenant)
            var booking1 = new Booking
            {
                SeekerId = tenant1.Id,
                PropertyId = prop1.Id,
                RoomId = r204.Id,
                SeatId = seatA.Id,
                MoveInDate = DateTime.SpecifyKind(new DateTime(2026, 1, 1), DateTimeKind.Utc),
                BookingFee = 2000,
                MonthlyRent = 6500,
                Status = BookingStatus.CheckedIn,
                Notes = "Student ID: 0242310005341437 (DIU). Bed A allocated."
            };
            context.Bookings.Add(booking1);
            await context.SaveChangesAsync();

            var agreement1 = new RentalAgreement
            {
                BookingId = booking1.Id,
                TenantId = tenant1.Id,
                OwnerId = owner1.Id,
                AgreementNumber = "AGR-2026-0001",
                MonthlyRent = 6500,
                SecurityDeposit = 10000,
                StartDate = DateTime.SpecifyKind(new DateTime(2026, 1, 1), DateTimeKind.Utc),
                EndDate = DateTime.SpecifyKind(new DateTime(2026, 12, 31), DateTimeKind.Utc),
                IsSigned = true,
                SignedAt = DateTime.SpecifyKind(new DateTime(2025, 12, 28), DateTimeKind.Utc),
                TermsAndConditions = "1. Rent payable by the 5th of each calendar month. 2. 30 days prior move-out notice required. 3. Security deposit of 10,000 BDT refundable upon clearance."
            };
            context.RentalAgreements.Add(agreement1);

            // Shahi Invoices
            var now = DateTime.UtcNow;
            var invCurrent = new Invoice
            {
                TenantId = tenant1.Id,
                PropertyId = prop1.Id,
                Month = now.Month,
                Year = now.Year,
                RentAmount = 6000,
                UtilityAmount = 500,
                PreviousDue = 0,
                TotalAmount = 6500,
                Status = InvoiceStatus.Pending,
                DueDate = DateTime.SpecifyKind(new DateTime(now.Year, now.Month, 10), DateTimeKind.Utc)
            };

            var prevMonth = now.AddMonths(-1);
            var invPast = new Invoice
            {
                TenantId = tenant1.Id,
                PropertyId = prop1.Id,
                Month = prevMonth.Month,
                Year = prevMonth.Year,
                RentAmount = 6000,
                UtilityAmount = 500,
                PreviousDue = 0,
                TotalAmount = 6500,
                Status = InvoiceStatus.Paid,
                DueDate = DateTime.SpecifyKind(new DateTime(prevMonth.Year, prevMonth.Month, 10), DateTimeKind.Utc),
                PaidAt = DateTime.SpecifyKind(new DateTime(prevMonth.Year, prevMonth.Month, 3), DateTimeKind.Utc),
                PaymentMethod = PaymentMethod.bKash
            };
            context.Invoices.AddRange(invCurrent, invPast);

            // Shahi Maintenance Complaint
            var complaint1 = new Complaint
            {
                TenantId = tenant1.Id,
                PropertyId = prop1.Id,
                Category = "Plumbing",
                Title = "Bathroom tap leaking continuously",
                Description = "The cold water tap in Room 204 bathroom has been leaking for 3 days and needs gasket replacement.",
                Status = ComplaintStatus.InProgress
            };
            context.Complaints.Add(complaint1);

            // B) Active Tenancy 2: Mahmudul Hasan
            var booking2 = new Booking
            {
                SeekerId = tenant2.Id,
                PropertyId = prop1.Id,
                RoomId = r101.Id,
                SeatId = r101_seatA.Id,
                MoveInDate = DateTime.SpecifyKind(new DateTime(2026, 2, 1), DateTimeKind.Utc),
                BookingFee = 2000,
                MonthlyRent = 6500,
                Status = BookingStatus.CheckedIn,
                Notes = "Bed 101-A window seat allocated."
            };
            context.Bookings.Add(booking2);

            var complaint2 = new Complaint
            {
                TenantId = tenant2.Id,
                PropertyId = prop1.Id,
                Category = "Internet",
                Title = "Common WiFi router restart needed",
                Description = "The second floor repeater is dropping signal intermittently during evening study hours.",
                Status = ComplaintStatus.Pending
            };
            context.Complaints.Add(complaint2);

            // C) Incoming Booking Application: Seeker Tanvir Hossain (Pending Review for Karim)
            var bookingPending = new Booking
            {
                SeekerId = seeker.Id,
                PropertyId = prop1.Id,
                RoomId = r101.Id,
                SeatId = r101_seatC.Id,
                MoveInDate = DateTime.SpecifyKind(new DateTime(2026, 12, 1), DateTimeKind.Utc),
                BookingFee = 2000,
                MonthlyRent = 6000,
                Status = BookingStatus.Pending,
                Notes = "DIU CSE student looking for immediate move-in from next semester."
            };
            context.Bookings.Add(bookingPending);

            await context.SaveChangesAsync();
        }
    }
}
