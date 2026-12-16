import SwiftUI
import WidgetKit

/// Medium widget view (329x155)
struct MediumWidgetView: View {
    let event: CountdownEvent
    let countdown: CountdownTime
    let targetDate: Date?
    let appearanceMode: WidgetAppearanceMode
    let countdownStyle: WidgetCountdownStyle
    let progress: Double
    
    @Environment(\.widgetRenderingMode) var widgetRenderingMode
    @Environment(\.colorScheme) var colorScheme
    
    var body: some View {
        if usesHeroLayout {
            heroLayout
        } else {
            headerLayout
        }
    }

    /// Focus style, today, and classic count-ups: the number is the hero so the
    /// widget reads at a glance instead of leaving the middle empty.
    private var usesHeroLayout: Bool {
        countdownStyle == .focus || (countdown.isComplete && !countdown.isPast)
            || (countdownStyle == .classic && countdown.isPast)
    }

    private var showsWash: Bool {
        widgetRenderingMode == .fullColor && event.emojiColor != nil
    }

    private var heroLayout: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 0) {
                    emojiBadgeView
                    Spacer(minLength: 6)
                    Text(event.title)
                        .font(.system(size: 16, weight: .bold))
                        .foregroundColor(foregroundColor)
                        .lineLimit(2)
                        .minimumScaleFactor(0.85)
                    // Count-ups show "… ago" in place of the date, like the small widget.
                    if !countdown.isPast, let date = targetDate {
                        Text(formatDate(date, countdown: countdown, countdownStyle: countdownStyle))
                            .font(.system(size: 12, weight: .medium))
                            .foregroundColor(mutedColor)
                            .lineLimit(1)
                            .padding(.top, 2)
                    }
                    if !countdown.isComplete || countdown.isPast {
                        Text(heroPhrase)
                            .font(.system(size: 12, weight: .medium))
                            .foregroundColor(mutedColor)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                            .padding(.top, 1)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)

                heroNumberView
                    .frame(maxHeight: .infinity, alignment: .topTrailing)
            }

            if !countdown.isPast && !countdown.isComplete {
                progressBar
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(alignment: .topLeading) {
            if showsWash, let hex = event.emojiColor {
                // Bleeds past the content margins to the widget edge.
                LinearGradient(colors: [Color(hex: hex).opacity(0.28), Color(hex: hex).opacity(0)],
                               startPoint: .topLeading, endPoint: .bottomTrailing)
                    .padding(-40)
            }
        }
    }

    @ViewBuilder
    private var heroNumberView: some View {
        if countdown.isComplete && !countdown.isPast {
            Text(RelativeTime.todayText(lang))
                .font(.system(size: 30, weight: .heavy, design: .rounded))
                .foregroundColor(.blue)
                .multilineTextAlignment(.trailing)
                .lineLimit(2)
                .minimumScaleFactor(0.6)
        } else {
            VStack(alignment: .trailing, spacing: 0) {
                Text(heroValue.formattedWithoutSeparator)
                    .font(.system(size: 58, weight: .heavy, design: .rounded))
                    .monospacedDigit()
                    .foregroundColor(foregroundColor)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .padding(.top, -capTopInset(58))
                Text(RelativeTime.label(heroUnitKey, lang))
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(mutedColor)
                    .offset(y: -4)
            }
        }
    }

    /// Days since for count-ups; days left, or hours on a timed event's last day.
    private var heroValue: Int {
        if countdown.isPast { return countdown.daysSince }
        return countdown.days > 0 ? countdown.days : countdown.hours
    }

    private var heroUnitKey: String {
        !countdown.isPast && countdown.days == 0 ? "hours" : "days"
    }

    /// Count-ups: the full "2 months, 5 days ago" phrase, same as the in-app card.
    /// Upcoming: the hours and minutes the big day count leaves out.
    private var heroPhrase: String {
        if countdown.isPast { return elapsedPhrase }
        let mins = "\(countdown.minutes) \(RelativeTime.label("min", lang))"
        return countdown.days > 0 ? "\(countdown.hours) \(RelativeTime.label("hours", lang)) · \(mins)" : mins
    }

    private var progressBar: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(mutedColor.opacity(0.2))
                Capsule()
                    .fill(accentColor)
                    .frame(width: max(6, geo.size.width * min(max(progress, 0), 1)))
            }
        }
        .frame(height: 6)
    }

    private var headerLayout: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Header with emoji badge, title and date
            HStack(spacing: 12) {
                // Emoji badge
                emojiBadgeView
                
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 6) {
                        Text(event.title)
                            .font(.system(size: 16, weight: .bold))
                            .foregroundColor(foregroundColor)
                            .lineLimit(1)
                        
                        if event.isRecurring {
                            HStack(spacing: 4) {
                                Image(systemName: "arrow.triangle.2.circlepath")
                                    .font(.system(size: 14))
                                    .foregroundColor(.blue)
                                
                                if let occurrenceNumber = event.getNextOccurrenceNumber() {
                                    Text("#\(occurrenceNumber)")
                                        .font(.system(size: 11, weight: .medium))
                                        .foregroundColor(.blue)
                                }
                            }
                        }
                    }
                    
                    if let date = targetDate {
                        Text(formatDate(date, countdown: countdown, countdownStyle: countdownStyle))
                            .font(.system(size: 12))
                            .foregroundColor(mutedColor)
                            .lineLimit(1)
                    }
                }
                
                Spacer()
            }
            
            Spacer()
            
            // Countdown display
            if countdown.isComplete && !countdown.isPast {
                Text(RelativeTime.todayText(lang))
                    .font(.system(size: 28, weight: .bold))
                    .foregroundColor(.blue)
            } else if countdownStyle == .visual {
                // Visual mode - progress bars
                ProgressBarsView(
                    progress: progress,
                    numBars: 14,
                    color: accentColor,
                    barWidth: 15,
                    barHeight: 52
                )
                .widgetAccentable(false)
            } else if countdownStyle == .classic {
                // Classic mode - flip clock style. Past elapsed uses the semantic
                // localized phrase (consistent with Focus) to avoid overflow.
                if countdown.isPast {
                    elapsedPhraseText
                } else if widgetRenderingMode == .vibrant || widgetRenderingMode == .accented {
                    HStack(spacing: 24) {
                        TimeUnitView(value: countdown.days, unit: RelativeTime.label("days", lang), foregroundColor: foregroundColor, mutedColor: mutedColor)
                        TimeUnitView(value: countdown.hours, unit: RelativeTime.label("hours", lang), foregroundColor: foregroundColor, mutedColor: mutedColor)
                        TimeUnitView(value: countdown.minutes, unit: RelativeTime.label("min", lang), foregroundColor: foregroundColor, mutedColor: mutedColor)
                    }
                } else {
                    HStack(spacing: 24) {
                        VStack(alignment: .center, spacing: 2) {
                            FlipDigitView(value: countdown.days, fontSize: 28, theme: flipDigitTheme)
                            Text(RelativeTime.label("days", lang))
                                .font(.system(size: 11))
                                .foregroundColor(mutedColor)
                        }
                        VStack(alignment: .center, spacing: 2) {
                            FlipDigitView(value: countdown.hours, fontSize: 28, theme: flipDigitTheme)
                            Text(RelativeTime.label("hours", lang))
                                .font(.system(size: 11))
                                .foregroundColor(mutedColor)
                        }
                        VStack(alignment: .center, spacing: 2) {
                            FlipDigitView(value: countdown.minutes, fontSize: 28, theme: flipDigitTheme)
                            Text(RelativeTime.label("min", lang))
                                .font(.system(size: 11))
                                .foregroundColor(mutedColor)
                        }
                    }
                }
            } else {
                // Focus mode - time breakdown
                if countdown.isPast {
                    elapsedPhraseText
                } else {
                    HStack(spacing: 24) {
                        TimeUnitView(value: countdown.days, unit: RelativeTime.label("days", lang), foregroundColor: foregroundColor, mutedColor: mutedColor)
                        TimeUnitView(value: countdown.hours, unit: RelativeTime.label("hours", lang), foregroundColor: foregroundColor, mutedColor: mutedColor)
                        TimeUnitView(value: countdown.minutes, unit: RelativeTime.label("min", lang), foregroundColor: foregroundColor, mutedColor: mutedColor)
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    // MARK: - Computed Properties

    private var lang: String { WidgetDataSync.shared.appLanguage() }

    @ViewBuilder
    private var elapsedPhraseText: some View {
        Text(elapsedPhrase)
            .font(.system(size: 22, weight: .bold))
            .foregroundColor(foregroundColor)
            .fixedSize(horizontal: false, vertical: true)
            .lineLimit(2)
    }

    /// "1 year, 2 weeks, 3 days ago" — mirrors the in-app card, days-only when legacy.
    private var elapsedPhrase: String {
        guard let target = targetDate else { return "" }
        return RelativeTime.phrase(
            target: target,
            includeTime: event.hasTime ?? false,
            legacy: event.resolveLegacy(globalLegacy: WidgetDataSync.shared.isLegacyTimeFormat()),
            lang: lang
        )
    }

    private var foregroundColor: Color {
        switch appearanceMode {
        case .light:
            return .primary
        case .dark:
            return .white
        case .transparent:
            return .primary
        case .tinted:
            return .primary
        }
    }
    
    private var mutedColor: Color {
        switch appearanceMode {
        case .light:
            return .secondary
        case .dark:
            return Color.white.opacity(0.7)
        case .transparent:
            return .secondary
        case .tinted:
            return .secondary
        }
    }
    
    private var flipDigitTheme: FlipDigitView.FlipDigitTheme {
        // For Clear (vibrant) and Tinted (accented) modes, always use light theme
        if widgetRenderingMode == .vibrant || widgetRenderingMode == .accented {
            return .light
        }
        // Use system color scheme to determine flip digit theme
        // This ensures the flip digits match the actual widget background
        if colorScheme == .dark || appearanceMode == .dark {
            return .dark
        }
        return .light
    }
    
    @ViewBuilder
    private var emojiBadgeView: some View {
        ZStack {
            badgeBackgroundView
                .emojiContainerClip(EmojiShape(rawValueOrDefault: event.emojiShape))

            // Render emoji as image to preserve colors in Clear/Tinted modes
            if let emojiImage = emojiToImage(event.emoji, size: 24) {
                if #available(iOS 18.0, *) {
                    Image(uiImage: emojiImage)
                        .widgetAccentedRenderingMode(.fullColor)
                } else {
                    Image(uiImage: emojiImage)
                }
            } else {
                Text(event.emoji)
                    .font(.system(size: 24))
            }
        }
    }
    
    private func emojiToImage(_ emoji: String, size: CGFloat) -> UIImage? {
        let font = UIFont.systemFont(ofSize: size)
        let attributes = [NSAttributedString.Key.font: font]
        let size = (emoji as NSString).size(withAttributes: attributes)
        
        UIGraphicsBeginImageContextWithOptions(size, false, 0)
        (emoji as NSString).draw(at: .zero, withAttributes: attributes)
        let image = UIGraphicsGetImageFromCurrentImageContext()
        UIGraphicsEndImageContext()
        
        return image
    }
    
    @ViewBuilder
    private var badgeBackgroundView: some View {
        // Handle different rendering modes
        if widgetRenderingMode == .accented {
            RoundedRectangle(cornerRadius: 14)
                .fill(Color.accentColor.opacity(0.3))
                .frame(width: 48, height: 48)
        } else if widgetRenderingMode == .vibrant {
            RoundedRectangle(cornerRadius: 14)
                .fill(Color.white.opacity(0.2))
                .frame(width: 48, height: 48)
        } else if let hexColor = event.emojiColor {
            // For full color mode, use the emoji color gradient
            let color = Color(hex: hexColor)
            RoundedRectangle(cornerRadius: 14)
                .fill(LinearGradient(
                    colors: [color, color.opacity(0.7)],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                ))
                .frame(width: 48, height: 48)
        } else {
            RoundedRectangle(cornerRadius: 14)
                .fill(LinearGradient(
                    colors: [Color.blue.opacity(0.3), Color.purple.opacity(0.3)],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                ))
                .frame(width: 48, height: 48)
        }
    }
    
    private var accentColor: Color {
        if let hexColor = event.emojiColor {
            return Color(hex: hexColor)
        }
        return .blue
    }
    
    private func formatDate(_ date: Date, countdown: CountdownTime, countdownStyle: WidgetCountdownStyle) -> String {
        let formatter = DateFormatter()
        let calendar = Calendar.current
        let currentYear = calendar.component(.year, from: Date())
        let dateYear = calendar.component(.year, from: date)
        let dateFormat = dateYear == currentYear ? "MMM d" : "MMM d, yyyy"
        
        if event.isRecurring {
            formatter.dateFormat = dateFormat
            let dateStr = formatter.string(from: date)
            if countdownStyle == .visual {
                let daysLabel = countdown.days == 1 ? "day" : "days"
                return "Next: \(dateStr) · \(countdown.days.formattedWithoutSeparator) \(daysLabel)"
            }
            return "Next: \(dateStr)"
        } else if countdown.isPast {
            formatter.dateFormat = dateFormat
            return formatter.string(from: date)
        } else {
            formatter.dateFormat = dateFormat
            let dateStr = formatter.string(from: date)
            if countdownStyle == .visual {
                let daysLabel = countdown.days == 1 ? "day" : "days"
                return "\(dateStr) · \(countdown.days.formattedWithoutSeparator) \(daysLabel)"
            }
            return dateStr
        }
    }
}

// MARK: - Time Unit View

struct TimeUnitView: View {
    let value: Int
    let unit: String
    var subtext: String? = nil
    let foregroundColor: Color
    let mutedColor: Color
    
    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(value.formattedWithoutSeparator)
                .font(.system(size: 28, weight: .bold))
                .foregroundColor(foregroundColor)
            
            if let subtext = subtext {
                Text("\(unit) \(subtext)")
                    .font(.system(size: 11))
                    .foregroundColor(mutedColor)
            } else {
                Text(unit)
                    .font(.system(size: 11))
                    .foregroundColor(mutedColor)
            }
        }
    }
}
