# Future Feature Roadmap — 3D Exhibition Platform

This document collects recommended next features and architectural upgrades to evolve the 3D exhibition platform from an interactive single-visitor mobile showcase into a multi-user, exhibitor-managed event platform.

---

## 1. Exhibitor Self-Service Portal & Sponsorship Tier Engine
- **Direct Asset Uploader**: Allow booth owners to upload their own fascia graphics, backwall murals, standee posters, and looping MP4 product reels directly into cloud storage or `/public/booths/<booth-id>/` with automatic aspect-ratio validation and texture compression (WebP / KTX2).
- **Tiered Booth & Banner Configurator**: Interactive floor-plan builder where organizers price and toggle booth footprints (`4×4`, `7×5.5`, `8.5×6.5` pavilion), brand-wrapped wall finishes, standee slots, hanging flags, and video walls—calculating sponsorship package totals automatically.
- **Sub-Booth Tenant Management**: Allow pavilion owners (like `A1 Apex Robotics` or `C2 Nimbus Cloud`) to invite partner startups to claim and brand individual inner sub-booths with separate schedules and lead-capture forms.

## 2. Spatial Audio & Live Broadcast Radio Enhancements
- **Distance-Attenuated Booth Audio**: Use Web Audio API `PannerNode` / spatial distance attenuation so booth video monitors and keynote stage speeches fade in naturally as the attendee walks closer in first-person view.
- **Voice-Synthesized / Multi-Language Radio Announcements**: Generate localized MP3 announcements per booth (using TTS or studio recordings) with a live "Next Up" queue and sponsor bid weighting dashboard.
- **Live Keynote Audio Stream**: Stream real-time keynote audio channels when the attendee stands inside the `K1` Keynote Plaza.

## 3. Mobile Navigation & Accessibility
- **Dual-Thumb Analog Joystick & Gyro Look**: Upgrade the D-pad with an optional smooth 360° analog thumbstick and opt-in device gyroscope look-around (`DeviceOrientationEvent`) for natural phone-tilting exploration.
- **Turn-by-Turn AR Arrow & Waypoint Breadcrumbs**: Render floating directional chevrons in first-person view and haptic micro-pulses (`navigator.vibrate`) when arriving at a bookmarked booth or turning corners.
- **Accessible Step-by-Step Keyboard & Screen-Reader Tour**: Add an automated "Guided Tour Mode" that walks visitors between saved itinerary stops with audio descriptions.

## 4. Social Presence & Real-Time Networking
- **Live Multiplayer Attendees**: Sync real attendee positions and customizable low-poly avatars via WebSockets / WebRTC so visitors see colleagues walking the aisles and can tap to wave or exchange digital business cards.
- **Booth Staff Video / Chat Huddles**: Let exhibitors mark themselves as "At Booth" to open quick live audio/text Q&A huddles when an attendee clicks their counter or sub-booth.
- **Attendee Badge & Passport Gamification**: Track booth check-ins, demo triggers, and session bookmarks toward event completion stamps or digital certificates.

## 5. Organizer Analytics & Performance
- **Foot-Traffic & Dwell-Time Heatmaps**: Aggregate anonymous first-person pathing, booth visit counts, and radio-triggered walk conversions onto the expanded Floor Plan map for exhibitors.
- **LOD & Progressive Asset Streaming**: Stream high-resolution booth banner textures and MP4 video decoders based on proximity to the first-person camera (`< 18m`), keeping mobile GPU memory low even at 50+ booths.
- **Offline PWA Support**: Cache booth directories, floor plans, and saved session itineraries via a service worker for spotty convention-center Wi-Fi.
