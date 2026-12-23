using Microsoft.EntityFrameworkCore;
using TheWay.Api.Models.Domain;

namespace TheWay.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    // These DbSets represent your database tables
    public DbSet<User> Users => Set<User>();
    public DbSet<DailyLog> DailyLogs => Set<DailyLog>();
    public DbSet<PriestQuote> PriestQuotes => Set<PriestQuote>();
    public DbSet<PriestReview> PriestReviews => Set<PriestReview>();
    public DbSet<UserNote> UserNotes => Set<UserNote>();
    public DbSet<BibleReading> BibleReadings => Set<BibleReading>();
    public DbSet<PushSubscription> PushSubscriptions => Set<PushSubscription>();
    public DbSet<NotificationSettings> NotificationSettings => Set<NotificationSettings>();
    public DbSet<NotificationLog> NotificationLogs => Set<NotificationLog>();
    public DbSet<UrgentMessage> UrgentMessages => Set<UrgentMessage>();
    public DbSet<AvailabilitySlot> AvailabilitySlots => Set<AvailabilitySlot>();
    public DbSet<Appointment> Appointments => Set<Appointment>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // ─────────────────────────────────────
        // USER table configuration
        // ─────────────────────────────────────
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(u => u.Id);

            entity.Property(u => u.FormalName)
                  .IsRequired()
                  .HasMaxLength(100);

            entity.Property(u => u.SpiritualName)
                  .IsRequired()
                  .HasMaxLength(100);

            entity.Property(u => u.Email)
                  .IsRequired()
                  .HasMaxLength(150);

            entity.HasIndex(u => u.Email)
                  .IsUnique();

            entity.Property(u => u.PasswordHash)
                  .IsRequired();

            entity.Property(u => u.Role)
                  .IsRequired()
                  .HasMaxLength(20);

            entity.Property(u => u.PhoneNumber)
                  .HasMaxLength(25);

            // Defaults also fill in existing rows when the migration adds the columns.
            entity.Property(u => u.TimeZone)
                  .IsRequired()
                  .HasMaxLength(64)
                  .HasDefaultValue("Africa/Addis_Ababa");

            entity.Property(u => u.Locale)
                  .IsRequired()
                  .HasMaxLength(5)
                  .HasDefaultValue("am");
        });

        // ─────────────────────────────────────
        // DAILYLOG table configuration
        // ─────────────────────────────────────
        modelBuilder.Entity<DailyLog>(entity =>
        {
            entity.HasKey(d => d.Id);

            // UNIQUE constraint: one log per user per day
            entity.HasIndex(d => new { d.UserId, d.LogDate })
                  .IsUnique();

            // Index on LogDate for fast queries and the 90-day purge job
            entity.HasIndex(d => d.LogDate);

            // Relationship: User has many DailyLogs
            entity.HasOne(d => d.User)
                  .WithMany(u => u.DailyLogs)
                  .HasForeignKey(d => d.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // ─────────────────────────────────────
        // PRIESTQUOTE table configuration
        // ─────────────────────────────────────
        modelBuilder.Entity<PriestQuote>(entity =>
        {
            entity.HasKey(q => q.Id);

            entity.Property(q => q.Content)
                  .IsRequired()
                  .HasMaxLength(500);

            // Index on IsActive for quickly fetching the current quote
            entity.HasIndex(q => q.IsActive);

            // Relationship: User (Priest) has many PriestQuotes
            entity.HasOne(q => q.Publisher)
                  .WithMany(u => u.PublishedQuotes)
                  .HasForeignKey(q => q.PublishedBy)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // ─────────────────────────────────────
        // PRIESTREVIEW table configuration
        // ─────────────────────────────────────
        modelBuilder.Entity<PriestReview>(entity =>
        {
            entity.HasKey(r => r.Id);

            entity.Property(r => r.Content)
                  .IsRequired()
                  .HasMaxLength(1000);

            // The God Child's reply: the 50-word rule is checked by the API;
            // 500 characters is only a safety cap
            entity.Property(r => r.Reply)
                  .HasMaxLength(500);

            // Index on ExpiresAt for the cleanup job
            entity.HasIndex(r => r.ExpiresAt);

            // Index on GodChildId for fast lookups per child
            entity.HasIndex(r => r.GodChildId);

            // Relationship: GodChild receives many reviews
            entity.HasOne(r => r.GodChild)
                  .WithMany(u => u.ReceivedReviews)
                  .HasForeignKey(r => r.GodChildId)
                  .OnDelete(DeleteBehavior.Cascade);

            // Relationship: Priest writes many reviews
            entity.HasOne(r => r.Priest)
                  .WithMany(u => u.WrittenReviews)
                  .HasForeignKey(r => r.PriestId)
                  .OnDelete(DeleteBehavior.Restrict); // Prevent cascade conflict
        });

        // ─────────────────────────────────────
        // USERNOTE table configuration
        // ─────────────────────────────────────
        modelBuilder.Entity<UserNote>(entity =>
        {
            entity.HasKey(n => n.Id);

            entity.Property(n => n.Content)
                  .IsRequired()
                  .HasMaxLength(2000);

            entity.HasOne(n => n.User)
                  .WithMany(u => u.Notes)
                  .HasForeignKey(n => n.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // ─────────────────────────────────────
        // BIBLE READING table configuration
        // ─────────────────────────────────────
        modelBuilder.Entity<BibleReading>(entity =>
        {
            entity.HasKey(r => r.Id);

            // One row per user per plan day: makes "mark as read" idempotent
            entity.HasIndex(r => new { r.UserId, r.EthYear, r.PlanDay }).IsUnique();

            entity.HasOne(r => r.User)
                  .WithMany()
                  .HasForeignKey(r => r.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // ─────────────────────────────────────
        // NOTIFICATIONS (Phase 5)
        // ─────────────────────────────────────
        modelBuilder.Entity<PushSubscription>(entity =>
        {
            entity.HasKey(s => s.Id);
            // A push address belongs to one browser: a second sign-in on that phone moves the row
            entity.HasIndex(s => s.Endpoint).IsUnique();
            entity.HasIndex(s => s.UserId);
            entity.Property(s => s.Endpoint).HasMaxLength(1000).IsRequired();
            entity.Property(s => s.P256dh).HasMaxLength(200).IsRequired();
            entity.Property(s => s.Auth).HasMaxLength(100).IsRequired();
            entity.HasOne(s => s.User).WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<NotificationSettings>(entity =>
        {
            entity.HasKey(s => s.UserId);
            entity.HasIndex(s => s.TelegramLinkToken).IsUnique();
            // One Telegram chat belongs to one account (and /stop finds it fast)
            entity.HasIndex(s => s.TelegramChatId).IsUnique();
            entity.Property(s => s.TelegramLinkToken).HasMaxLength(64);
            entity.HasOne(s => s.User).WithOne().HasForeignKey<NotificationSettings>(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<NotificationLog>(entity =>
        {
            entity.HasKey(l => l.Id);
            // At most once: inserting the same (user, key) twice fails
            entity.HasIndex(l => new { l.UserId, l.Key }).IsUnique();
            entity.Property(l => l.Key).HasMaxLength(100).IsRequired();
            entity.HasOne(l => l.User).WithMany().HasForeignKey(l => l.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        // ─────────────────────────────────────
        // URGENT MESSAGES (Phase 7)
        // ─────────────────────────────────────
        modelBuilder.Entity<UrgentMessage>(entity =>
        {
            entity.HasKey(m => m.Id);
            entity.Property(m => m.Content).HasMaxLength(UrgentMessage.MaxLength).IsRequired();
            // Inbox (to me, newest first) and the limit count (from me, in a window)
            entity.HasIndex(m => new { m.RecipientId, m.CreatedAt });
            entity.HasIndex(m => new { m.SenderId, m.CreatedAt });
            // Deleting either person deletes their urgent messages
            entity.HasOne(m => m.Sender).WithMany().HasForeignKey(m => m.SenderId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(m => m.Recipient).WithMany().HasForeignKey(m => m.RecipientId).OnDelete(DeleteBehavior.Cascade);
        });

        // ─────────────────────────────────────
        // APPOINTMENTS (Phase 8)
        // ─────────────────────────────────────
        modelBuilder.Entity<AvailabilitySlot>(entity =>
        {
            entity.HasKey(s => s.Id);
            entity.Property(s => s.Mode).HasConversion<string>().HasMaxLength(20);
            entity.Property(s => s.Location).HasMaxLength(AvailabilitySlot.LocationMaxLength);
            entity.HasIndex(s => new { s.PriestId, s.StartUtc });
            entity.HasOne(s => s.Priest).WithMany().HasForeignKey(s => s.PriestId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Appointment>(entity =>
        {
            entity.HasKey(a => a.Id);
            entity.Property(a => a.Mode).HasConversion<string>().HasMaxLength(20);
            entity.Property(a => a.Purpose).HasConversion<string>().HasMaxLength(20);
            entity.Property(a => a.Status).HasConversion<string>().HasMaxLength(20);
            entity.Property(a => a.Location).HasMaxLength(AvailabilitySlot.LocationMaxLength);
            entity.Property(a => a.Note).HasMaxLength(Appointment.NoteMaxLength);
            entity.Property(a => a.CancelReason).HasMaxLength(Appointment.NoteMaxLength);
            entity.HasIndex(a => new { a.GodChildId, a.StartUtc });
            entity.HasIndex(a => new { a.PriestId, a.StartUtc });
            // One booking per slot, enforced by the database (cancelled ones don't count)
            entity.HasIndex(a => a.SlotId)
                  .IsUnique()
                  .HasFilter("\"Status\" = 'Booked'");
            entity.HasOne(a => a.Slot).WithMany().HasForeignKey(a => a.SlotId).OnDelete(DeleteBehavior.SetNull);
            entity.HasOne(a => a.Priest).WithMany().HasForeignKey(a => a.PriestId).OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(a => a.GodChild).WithMany().HasForeignKey(a => a.GodChildId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
