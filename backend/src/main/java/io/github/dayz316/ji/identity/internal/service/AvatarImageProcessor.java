package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.springframework.stereotype.Component;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;

/**
 * Validates image signatures, enforces dimension bounds before decoding, and re-encodes to clean JPEG
 * so EXIF/metadata and script payloads are stripped.
 */
@Component
public class AvatarImageProcessor {
    static final int MAX_INPUT_BYTES = 2_097_152;
    static final int MAX_DIMENSION = 4096;
    static final long MAX_PIXELS = 16_777_216L;
    static final int OUTPUT_MAX_SIZE = 512;
    private static final float JPEG_QUALITY = 0.86f;

    public byte[] process(byte[] rawBytes) {
        if (rawBytes == null || rawBytes.length == 0) {
            throw invalidImage();
        }
        if (rawBytes.length > MAX_INPUT_BYTES) {
            throw new ApiProblem(413, "PAYLOAD_TOO_LARGE", "problem.payloadTooLarge");
        }
        if (!hasSupportedMagic(rawBytes)) {
            throw invalidImage();
        }
        BufferedImage source = decodeBounded(rawBytes);
        BufferedImage normalized = normalize(source);
        return encodeJpeg(normalized);
    }

    private static BufferedImage decodeBounded(byte[] rawBytes) {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(rawBytes))) {
            if (input == null) {
                throw invalidImage();
            }
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw invalidImage();
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width < 1 || height < 1 || width > MAX_DIMENSION || height > MAX_DIMENSION
                    || (long) width * height > MAX_PIXELS) {
                    throw invalidImage();
                }
                BufferedImage decoded = reader.read(0);
                if (decoded == null) {
                    throw invalidImage();
                }
                return decoded;
            } finally {
                reader.dispose();
            }
        } catch (ApiProblem ex) {
            throw ex;
        } catch (IOException | RuntimeException ex) {
            throw invalidImage();
        }
    }

    private static BufferedImage normalize(BufferedImage source) {
        int width = source.getWidth();
        int height = source.getHeight();
        int side = Math.min(width, height);
        int sx = (width - side) / 2;
        int sy = (height - side) / 2;
        int target = Math.min(side, OUTPUT_MAX_SIZE);

        var output = new BufferedImage(target, target, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = output.createGraphics();
        try {
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, target, target);
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            graphics.drawImage(source, 0, 0, target, target, sx, sy, sx + side, sy + side, null);
        } finally {
            graphics.dispose();
        }
        return output;
    }

    private static byte[] encodeJpeg(BufferedImage image) {
        Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpeg");
        if (!writers.hasNext()) {
            throw new IllegalStateException("JPEG ImageWriter unavailable");
        }
        ImageWriter writer = writers.next();
        var buffer = new ByteArrayOutputStream(32_768);
        try (ImageOutputStream output = ImageIO.createImageOutputStream(buffer)) {
            if (output == null) {
                throw invalidImage();
            }
            writer.setOutput(output);
            ImageWriteParam param = writer.getDefaultWriteParam();
            if (param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(JPEG_QUALITY);
            }
            writer.write(null, new IIOImage(image, null, null), param);
            output.flush();
            return buffer.toByteArray();
        } catch (IOException | RuntimeException ex) {
            throw invalidImage();
        } finally {
            writer.dispose();
        }
    }

    private static boolean hasSupportedMagic(byte[] bytes) {
        return isJpeg(bytes) || isPng(bytes) || isGif(bytes);
    }

    private static boolean isJpeg(byte[] bytes) {
        return bytes.length >= 3
            && (bytes[0] & 0xFF) == 0xFF
            && (bytes[1] & 0xFF) == 0xD8
            && (bytes[2] & 0xFF) == 0xFF;
    }

    private static boolean isPng(byte[] bytes) {
        return bytes.length >= 8
            && (bytes[0] & 0xFF) == 0x89
            && bytes[1] == 0x50
            && bytes[2] == 0x4E
            && bytes[3] == 0x47
            && bytes[4] == 0x0D
            && bytes[5] == 0x0A
            && bytes[6] == 0x1A
            && bytes[7] == 0x0A;
    }

    private static boolean isGif(byte[] bytes) {
        return bytes.length >= 6
            && bytes[0] == 'G'
            && bytes[1] == 'I'
            && bytes[2] == 'F'
            && bytes[3] == '8'
            && (bytes[4] == '7' || bytes[4] == '9')
            && bytes[5] == 'a';
    }

    private static ApiProblem invalidImage() {
        return new ApiProblem(400, "AVATAR_INVALID_IMAGE", "problem.avatarInvalidImage");
    }
}
