package io.github.dayz316.ji.identity.internal.service;

import io.github.dayz316.ji.shared.api.ApiProblem;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

class AvatarImageProcessorTests {
    private final AvatarImageProcessor processor = new AvatarImageProcessor();

    @Test
    void cropsAndResizesValidPngToCleanSquareJpeg() throws Exception {
        var source = new BufferedImage(1200, 800, BufferedImage.TYPE_INT_ARGB);
        var g = source.createGraphics();
        g.setColor(new Color(242, 81, 34, 180));
        g.fillRect(0, 0, 1200, 800);
        g.dispose();

        var out = new ByteArrayOutputStream();
        assertTrue(ImageIO.write(source, "png", out));

        byte[] result = processor.process(out.toByteArray());
        assertTrue(result.length > 0);
        assertEquals(0xFF, result[0] & 0xFF);
        assertEquals(0xD8, result[1] & 0xFF);
        assertEquals(0xFF, result[2] & 0xFF);

        BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(result));
        assertNotNull(decoded);
        assertEquals(AvatarImageProcessor.OUTPUT_MAX_SIZE, decoded.getWidth());
        assertEquals(AvatarImageProcessor.OUTPUT_MAX_SIZE, decoded.getHeight());
    }

    @Test
    void preservesSmallerImagesWithoutUpscalingPastOriginalSquare() throws Exception {
        var source = new BufferedImage(300, 200, BufferedImage.TYPE_INT_RGB);
        var out = new ByteArrayOutputStream();
        assertTrue(ImageIO.write(source, "gif", out));

        byte[] result = processor.process(out.toByteArray());
        BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(result));
        assertNotNull(decoded);
        assertEquals(200, decoded.getWidth());
        assertEquals(200, decoded.getHeight());
    }

    @Test
    void rejectsSvgTextAndEmptyPayloads() {
        byte[] svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>"
            .getBytes(StandardCharsets.UTF_8);
        var svgFailure = assertThrows(ApiProblem.class, () -> processor.process(svg));
        assertEquals(400, svgFailure.status);
        assertEquals("AVATAR_INVALID_IMAGE", svgFailure.code);

        var emptyFailure = assertThrows(ApiProblem.class, () -> processor.process(new byte[0]));
        assertEquals(400, emptyFailure.status);
        assertEquals("AVATAR_INVALID_IMAGE", emptyFailure.code);
    }

    @Test
    void rejectsOversizedPayloadsWith413() {
        byte[] oversized = new byte[AvatarImageProcessor.MAX_INPUT_BYTES + 1];
        oversized[0] = (byte) 0xFF;
        oversized[1] = (byte) 0xD8;
        oversized[2] = (byte) 0xFF;

        var failure = assertThrows(ApiProblem.class, () -> processor.process(oversized));
        assertEquals(413, failure.status);
        assertEquals("PAYLOAD_TOO_LARGE", failure.code);
    }
}
