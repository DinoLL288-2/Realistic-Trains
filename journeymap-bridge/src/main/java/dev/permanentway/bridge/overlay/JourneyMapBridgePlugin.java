package dev.permanentway.bridge.overlay;

import dev.permanentway.bridge.BridgeState;
import dev.permanentway.bridge.PermanentWayBridge;
import journeymap.api.v2.client.IClientAPI;
import journeymap.api.v2.client.IClientPlugin;
import journeymap.api.v2.common.JourneyMapPlugin;

/**
 * Found by JourneyMap through the annotation. This class must only be loaded
 * when JourneyMap is installed; the rest of the mod works without it.
 */
@JourneyMapPlugin(apiVersion = "2.0.0")
public final class JourneyMapBridgePlugin implements IClientPlugin
{
    public JourneyMapBridgePlugin()
    {
    }

    @Override
    public void initialize(IClientAPI api)
    {
        BridgeState.setApplier(new JourneyMapLineApplier(api));
        try
        {
            BridgeState.reload();
        }
        catch (Exception exception)
        {
            PermanentWayBridge.LOGGER.info("No line overlay loaded at startup: {}", exception.getMessage());
        }
    }

    @Override
    public String getModId()
    {
        return PermanentWayBridge.MODID;
    }
}
