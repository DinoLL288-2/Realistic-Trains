package dev.permanentway.bridge.overlay;

import com.google.gson.Gson;
import com.google.gson.JsonParseException;

import java.util.List;
import java.util.regex.Pattern;

/**
 * The JSON document exported by the line survey. This class deliberately has no
 * Minecraft or JourneyMap imports so it can be unit tested without a game.
 *
 * <p>The file is user-editable, so every value is validated before it reaches
 * JourneyMap. Unknown fields are ignored to keep the format forward-compatible.</p>
 */
public final class LineDocument
{
    public static final String FORMAT = "permanent-way-line";
    public static final int VERSION = 1;

    private static final Gson GSON = new Gson();
    private static final Pattern DIMENSION = Pattern.compile("[a-z0-9_.-]+:[a-z0-9_./-]+");
    private static final Pattern COLOUR = Pattern.compile("#[0-9a-fA-F]{6}");
    private static final int MAX_OVERLAYS = 256;
    private static final int MAX_POINTS = 50_000;
    private static final int WORLD_LIMIT = 30_000_000;
    private static final long MAX_JSON_CHARS = 8_000_000L;

    public String format;
    public int version;
    public String name;
    public String dimension = "minecraft:overworld";
    public Integer datumY;
    public Double scaleMPerBlock;
    public Origin origin;
    public List<Overlay> overlays;

    public static LineDocument parse(String json)
    {
        if (json == null || json.isBlank())
        {
            throw new IllegalArgumentException("The overlay file is empty.");
        }
        if (json.length() > MAX_JSON_CHARS)
        {
            throw new IllegalArgumentException("The overlay file is too large (limit 8 MB).");
        }

        LineDocument document;
        try
        {
            document = GSON.fromJson(json, LineDocument.class);
        }
        catch (JsonParseException exception)
        {
            throw new IllegalArgumentException("The overlay file is not valid JSON: " + exception.getMessage(), exception);
        }
        if (document == null)
        {
            throw new IllegalArgumentException("The overlay file contains no document.");
        }
        document.validate();
        return document;
    }

    public void validate()
    {
        if (!FORMAT.equals(format))
        {
            throw error("expected format \"" + FORMAT + "\", found " + describe(format) + ".");
        }
        if (version != VERSION)
        {
            throw error("expected version " + VERSION + ", found " + version + ".");
        }
        if (name != null && name.length() > 160)
        {
            throw error("the line name is longer than 160 characters.");
        }
        if (!DIMENSION.matcher(dimensionId()).matches())
        {
            throw error("dimension \"" + dimensionId() + "\" is not a valid namespaced id.");
        }
        if (datumY != null && (datumY < -2048 || datumY > 2048))
        {
            throw error("datum Y " + datumY + " is outside the supported -2048..2048 range.");
        }
        if (scaleMPerBlock != null && (!Double.isFinite(scaleMPerBlock) || scaleMPerBlock <= 0 || scaleMPerBlock > 1000))
        {
            throw error("scaleMPerBlock must be a finite number between 0 and 1000.");
        }
        if (origin != null && (!Double.isFinite(origin.x) || !Double.isFinite(origin.z)))
        {
            throw error("the origin coordinates must be finite numbers.");
        }
        if (overlays == null || overlays.isEmpty())
        {
            throw error("there are no overlays to draw.");
        }
        if (overlays.size() > MAX_OVERLAYS)
        {
            throw error("there are more than " + MAX_OVERLAYS + " overlays.");
        }

        int totalPoints = 0;
        for (int index = 0; index < overlays.size(); index += 1)
        {
            Overlay overlay = overlays.get(index);
            String where = "overlay " + (index + 1);
            if (overlay == null)
            {
                throw error(where + " is null.");
            }
            if (overlay.label != null && overlay.label.length() > 160)
            {
                throw error(where + " has a label longer than 160 characters.");
            }
            if (overlay.kind != null && overlay.kind.length() > 32)
            {
                throw error(where + " has a kind longer than 32 characters.");
            }
            checkColour(where, "strokeColor", overlay.strokeColor);
            checkColour(where, "fillColor", overlay.fillColor);
            checkColour(where, "labelColor", overlay.labelColor);
            if (overlay.strokeOpacity < 0 || overlay.strokeOpacity > 1)
            {
                throw error(where + " has strokeOpacity outside 0..1.");
            }
            if (overlay.fillOpacity < 0 || overlay.fillOpacity > 1)
            {
                throw error(where + " has fillOpacity outside 0..1.");
            }
            if (overlay.strokeWidth < 0.25f || overlay.strokeWidth > 8f)
            {
                throw error(where + " has strokeWidth outside 0.25..8.");
            }
            if (overlay.points == null || overlay.points.size() < 3)
            {
                throw error(where + " needs at least three points.");
            }

            totalPoints += overlay.points.size();
            if (totalPoints > MAX_POINTS)
            {
                throw error("the document has more than " + MAX_POINTS + " points.");
            }

            for (int pointIndex = 0; pointIndex < overlay.points.size(); pointIndex += 1)
            {
                double[] point = overlay.points.get(pointIndex);
                if (point == null || point.length != 2)
                {
                    throw error(where + " point " + (pointIndex + 1) + " must be [x, z].");
                }
                if (!Double.isFinite(point[0]) || !Double.isFinite(point[1]))
                {
                    throw error(where + " point " + (pointIndex + 1) + " is not finite.");
                }
                if (Math.abs(point[0]) > WORLD_LIMIT || Math.abs(point[1]) > WORLD_LIMIT)
                {
                    throw error(where + " point " + (pointIndex + 1) + " is outside the world border.");
                }
            }
            if (Math.abs(ringArea(overlay.points)) < 1e-6)
            {
                throw error(where + " encloses no area. A ribbon needs width.");
            }
        }
    }

    public String nameOrDefault()
    {
        return name == null || name.isBlank() ? "Line overlay" : name.trim();
    }

    public String dimensionId()
    {
        return dimension == null || dimension.isBlank() ? "minecraft:overworld" : dimension.trim();
    }

    public int datumYOrDefault()
    {
        return datumY == null ? 64 : datumY;
    }

    /** JourneyMap's x/z winding convention: counter-clockwise is positive. */
    public static double ringArea(List<double[]> points)
    {
        double sum = 0;
        for (int index = 0; index < points.size(); index += 1)
        {
            double[] a = points.get(index);
            double[] b = points.get((index + 1) % points.size());
            sum += (b[0] - a[0]) * (b[1] + a[1]);
        }
        return sum;
    }

    private void checkColour(String where, String field, String value)
    {
        if (value == null || !COLOUR.matcher(value).matches())
        {
            throw error(where + " has an invalid " + field + " (expected #rrggbb).");
        }
    }

    private static String describe(String value)
    {
        return value == null ? "nothing" : "\"" + value + "\"";
    }

    private static IllegalArgumentException error(String message)
    {
        return new IllegalArgumentException("Overlay file: " + message);
    }

    public static final class Origin
    {
        public double x;
        public double z;
    }

    public static final class Overlay
    {
        public String label;
        public String kind = "line";
        public List<double[]> points;
        public String strokeColor = "#9fb383";
        public String fillColor = "#9fb383";
        public String labelColor = "#e9e5d8";
        public float strokeOpacity = 0.9f;
        public float fillOpacity = 0.25f;
        public float strokeWidth = 2f;
    }
}
