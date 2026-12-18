package io.github.dayz316.ji.ai.internal.service;

import java.util.Base64;
import java.util.Set;

import static io.github.dayz316.ji.ai.internal.service.AiService.problem;

/**
 * Shared validator and decoder for user-uploaded JPEG, PNG, and WebP data URLs.
 */
final class AiImageCodec {
    static final int MAX_IMAGE_BYTES = 2 * 1024 * 1024;
    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    private AiImageCodec() {
    }

    static DecodedImage decode(String dataUrl) {
        if (dataUrl == null || dataUrl.isBlank()) {
            return null;
        }
        String trimmed = dataUrl.strip();
        if (!trimmed.startsWith("data:")) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        int marker = trimmed.indexOf(";base64,");
        if (marker <= "data:".length()) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        String mediaType = trimmed.substring("data:".length(), marker);
        if (!ALLOWED_IMAGE_TYPES.contains(mediaType)) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        String payload = stripAsciiWhitespace(trimmed.substring(marker + ";base64,".length()));
        if (payload.isEmpty()) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(payload);
        } catch (IllegalArgumentException ex) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        if (bytes.length == 0 || bytes.length > MAX_IMAGE_BYTES || !matchesMagic(mediaType, bytes)) {
            throw problem(400, "AI_IMAGE_INVALID");
        }
        return new DecodedImage(mediaType, bytes, Base64.getEncoder().encodeToString(bytes));
    }

    private static String stripAsciiWhitespace(String value) {
        var sb = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            if (!Character.isWhitespace(ch)) {
                sb.append(ch);
            }
        }
        return sb.toString();
    }

    private static boolean matchesMagic(String mediaType, byte[] bytes) {
        return switch (mediaType) {
            case "image/jpeg" -> bytes.length >= 3 && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8
                && (bytes[2] & 0xFF) == 0xFF;
            case "image/png" -> bytes.length >= 8 && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 0x50
                && bytes[2] == 0x4E && bytes[3] == 0x47 && bytes[4] == 0x0D && bytes[5] == 0x0A
                && bytes[6] == 0x1A && bytes[7] == 0x0A;
            case "image/webp" -> bytes.length >= 12 && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F'
                && bytes[3] == 'F' && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
            default -> false;
        };
    }

    record DecodedImage(String mediaType, byte[] bytes, String base64Data) {
        AiUpstream.ImagePart toImagePart() {
            return new AiUpstream.ImagePart(mediaType, base64Data);
        }
    }
}
