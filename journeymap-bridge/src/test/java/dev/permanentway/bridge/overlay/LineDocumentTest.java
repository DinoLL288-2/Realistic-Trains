package dev.permanentway.bridge.overlay;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LineDocumentTest
{
    private static final String VALID = """
            {
              "format": "permanent-way-line",
              "version": 1,
              "name": "Test line",
              "dimension": "minecraft:overworld",
              "datumY": 70,
              "scaleMPerBlock": 2,
              "origin": { "x": 100, "z": -40 },
              "overlays": [
                {
                  "label": "Test line",
                  "kind": "line",
                  "points": [[0, 4], [20, 4], [20, 0], [0, 0]],
                  "strokeColor": "#9fb383",
                  "fillColor": "#9fb383",
                  "labelColor": "#e9e5d8",
                  "strokeOpacity": 0.9,
                  "fillOpacity": 0.18,
                  "strokeWidth": 2
                },
                {
                  "label": "Halt",
                  "kind": "station",
                  "points": [[0, 4], [4, 4], [4, 0], [0, 0]]
                }
              ]
            }
            """;

    @Test
    void parsesTheExportedDocument()
    {
        LineDocument document = LineDocument.parse(VALID);

        assertEquals("Test line", document.nameOrDefault());
        assertEquals("minecraft:overworld", document.dimensionId());
        assertEquals(70, document.datumYOrDefault());
        assertEquals(2, document.overlays.size());
        assertEquals(4, document.overlays.get(1).points.size());
        assertTrue(LineDocument.ringArea(document.overlays.get(0).points) > 0);
    }

    @Test
    void appliesDocumentedDefaults()
    {
        LineDocument document = LineDocument.parse("""
                {
                  "format": "permanent-way-line",
                  "version": 1,
                  "overlays": [
                    { "points": [[0, 1], [1, 1], [1, 0]] }
                  ]
                }
                """);

        assertEquals("Line overlay", document.nameOrDefault());
        assertEquals("minecraft:overworld", document.dimensionId());
        assertEquals(64, document.datumYOrDefault());
        assertEquals("line", document.overlays.get(0).kind);
        assertEquals("#9fb383", document.overlays.get(0).strokeColor);
    }

    @Test
    void ignoresUnknownFieldsForForwardCompatibility()
    {
        LineDocument document = LineDocument.parse(VALID.replace(
                "\"version\": 1,",
                "\"version\": 1, \"futureField\": { \"anything\": true },"));
        assertEquals(2, document.overlays.size());
    }

    @Test
    void rejectsOtherFormatsAndVersions()
    {
        assertMessage("format", () -> LineDocument.parse(VALID.replace("permanent-way-line", "something-else")));
        assertMessage("version", () -> LineDocument.parse(VALID.replace("\"version\": 1", "\"version\": 2")));
    }

    @Test
    void rejectsEmptyOrMalformedFiles()
    {
        assertMessage("empty", () -> LineDocument.parse("  "));
        assertMessage("valid JSON", () -> LineDocument.parse("{ not json"));
    }

    @Test
    void rejectsUnsafeGeometry()
    {
        assertMessage("at least three points", () -> LineDocument.parse(VALID.replace(
                "[[0, 4], [20, 4], [20, 0], [0, 0]]",
                "[[0, 4], [20, 4]]")));
        assertMessage("world border", () -> LineDocument.parse(VALID.replace(
                "[[0, 4], [20, 4], [20, 0], [0, 0]]",
                "[[0, 4], [40000000, 4], [40000000, 0], [0, 0]]")));
        assertMessage("no area", () -> LineDocument.parse(VALID.replace(
                "[[0, 4], [20, 4], [20, 0], [0, 0]]",
                "[[0, 0], [10, 0], [20, 0], [30, 0]]")));
    }

    @Test
    void rejectsBadColoursAndNamespacedIds()
    {
        assertMessage("strokeColor", () -> LineDocument.parse(VALID.replace("#9fb383", "green")));
        assertMessage("dimension", () -> LineDocument.parse(VALID.replace("minecraft:overworld", "overworld")));
    }

    private static void assertMessage(String fragment, Runnable action)
    {
        IllegalArgumentException exception = assertThrows(IllegalArgumentException.class, action::run);
        assertTrue(
                exception.getMessage().toLowerCase().contains(fragment.toLowerCase()),
                "expected message containing \"" + fragment + "\" but got: " + exception.getMessage());
    }
}
