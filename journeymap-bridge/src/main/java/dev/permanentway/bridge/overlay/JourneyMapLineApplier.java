package dev.permanentway.bridge.overlay;

import dev.permanentway.bridge.BridgeState;
import dev.permanentway.bridge.PermanentWayBridge;
import journeymap.api.v2.client.IClientAPI;
import journeymap.api.v2.client.display.PolygonOverlay;
import journeymap.api.v2.client.model.MapPolygon;
import journeymap.api.v2.client.model.ShapeProperties;
import journeymap.api.v2.client.model.TextProperties;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.Level;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Turns a validated {@link LineDocument} into JourneyMap polygon overlays.
 * Only this class (and the plugin that constructs it) touches JourneyMap types.
 */
final class JourneyMapLineApplier implements BridgeState.Applier
{
    private static final int GROUP_ORDER = 100;
    private static final int FALLBACK_COLOUR = 0x9fb383;
    private static final int LABEL_COLOUR = 0xe9e5d8;

    private final IClientAPI api;
    private final List<PolygonOverlay> shown = new ArrayList<>();

    JourneyMapLineApplier(IClientAPI api)
    {
        this.api = api;
    }

    @Override
    public synchronized String apply(LineDocument document)
    {
        clear();

        ResourceLocation id = ResourceLocation.tryParse(document.dimensionId());
        if (id == null)
        {
            throw new IllegalArgumentException("Invalid dimension id: " + document.dimensionId());
        }
        ResourceKey<Level> dimension = ResourceKey.create(Registries.DIMENSION, id);
        int datumY = document.datumYOrDefault();

        try
        {
            for (int index = 0; index < document.overlays.size(); index += 1)
            {
                PolygonOverlay overlay = build(document, document.overlays.get(index), dimension, datumY, index);
                api.show(overlay);
                shown.add(overlay);
            }
        }
        catch (Exception exception)
        {
            clear();
            PermanentWayBridge.LOGGER.warn("JourneyMap rejected the overlay", exception);
            throw new IllegalStateException("JourneyMap rejected an overlay: " + exception.getMessage(), exception);
        }

        long ribbons = document.overlays.stream().filter(overlay -> "line".equals(overlay.kind)).count();
        long markers = document.overlays.size() - ribbons;
        return ribbons + " ribbon(s), " + markers + " marker(s)";
    }

    @Override
    public synchronized void clear()
    {
        for (int index = shown.size() - 1; index >= 0; index -= 1)
        {
            api.remove(shown.get(index));
        }
        shown.clear();
    }

    private static PolygonOverlay build(
            LineDocument document,
            LineDocument.Overlay spec,
            ResourceKey<Level> dimension,
            int datumY,
            int index)
    {
        MapPolygon polygon = new MapPolygon(toPoints(spec, datumY));

        ShapeProperties shape = new ShapeProperties()
                .setStrokeColor(colour(spec.strokeColor, FALLBACK_COLOUR))
                .setStrokeOpacity(spec.strokeOpacity)
                .setFillColor(colour(spec.fillColor, FALLBACK_COLOUR))
                .setFillOpacity(spec.fillOpacity)
                .setStrokeWidth(spec.strokeWidth);

        TextProperties text = new TextProperties()
                .setColor(colour(spec.labelColor, LABEL_COLOUR))
                .setOpacity(1f)
                .setBackgroundColor(0x0d0f0c)
                .setBackgroundOpacity(0.35f)
                .setFontShadow(true);

        String label = spec.label == null || spec.label.isBlank() ? document.nameOrDefault() : spec.label.trim();

        PolygonOverlay overlay = new PolygonOverlay(PermanentWayBridge.MODID, dimension, shape, polygon);
        overlay.setLabel(label);
        overlay.setTitle(document.nameOrDefault());
        overlay.setOverlayGroupName("Permanent Way");
        overlay.setTextProperties(text);
        overlay.setDisplayOrder(GROUP_ORDER + index);
        return overlay;
    }

    private static List<BlockPos> toPoints(LineDocument.Overlay spec, int datumY)
    {
        List<BlockPos> points = new ArrayList<>(spec.points.size());
        for (double[] pair : spec.points)
        {
            BlockPos point = new BlockPos(
                    (int) Math.round(pair[0]),
                    datumY,
                    (int) Math.round(pair[1]));
            if (points.isEmpty() || !points.get(points.size() - 1).equals(point))
            {
                points.add(point);
            }
        }
        if (points.size() > 1 && points.get(0).equals(points.get(points.size() - 1)))
        {
            points.remove(points.size() - 1);
        }
        if (points.size() < 3)
        {
            throw new IllegalArgumentException("An overlay collapsed to fewer than three blocks after rounding.");
        }

        // The API treats counter-clockwise rings as hulls and asks for the
        // lower-left (south-west) point first. The site exports that way, but a
        // hand-edited file may not.
        if (ringArea(points) < 0)
        {
            Collections.reverse(points);
        }
        int start = 0;
        for (int index = 1; index < points.size(); index += 1)
        {
            BlockPos point = points.get(index);
            BlockPos best = points.get(start);
            if (point.getX() - point.getZ() < best.getX() - best.getZ())
            {
                start = index;
            }
        }
        if (start > 0)
        {
            Collections.rotate(points, -start);
        }
        return points;
    }

    private static double ringArea(List<BlockPos> points)
    {
        double sum = 0;
        for (int index = 0; index < points.size(); index += 1)
        {
            BlockPos a = points.get(index);
            BlockPos b = points.get((index + 1) % points.size());
            sum += (double) (b.getX() - a.getX()) * (b.getZ() + a.getZ());
        }
        return sum;
    }

    private static int colour(String value, int fallback)
    {
        if (value == null || value.length() != 7 || value.charAt(0) != '#')
        {
            return fallback;
        }
        try
        {
            return Integer.parseInt(value.substring(1), 16);
        }
        catch (NumberFormatException exception)
        {
            return fallback;
        }
    }
}
