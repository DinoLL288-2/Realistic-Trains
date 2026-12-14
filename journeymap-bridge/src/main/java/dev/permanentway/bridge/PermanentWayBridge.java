package dev.permanentway.bridge;

import com.mojang.brigadier.arguments.StringArgumentType;
import net.minecraft.ChatFormatting;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.network.chat.Component;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.client.event.RegisterClientCommandsEvent;
import net.neoforged.neoforge.common.NeoForge;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.nio.file.InvalidPathException;
import java.nio.file.Path;

@Mod(value = PermanentWayBridge.MODID, dist = Dist.CLIENT)
public final class PermanentWayBridge
{
    public static final String MODID = "permanentway_bridge";
    public static final Logger LOGGER = LoggerFactory.getLogger("Permanent Way Bridge");

    public PermanentWayBridge(IEventBus modEventBus)
    {
        NeoForge.EVENT_BUS.addListener(RegisterClientCommandsEvent.class, this::registerCommands);
    }

    private void registerCommands(RegisterClientCommandsEvent event)
    {
        event.getDispatcher().register(
                Commands.literal("pwline")
                        .executes(context -> reload(context.getSource()))
                        .then(Commands.literal("reload")
                                .executes(context -> reload(context.getSource())))
                        .then(Commands.literal("status")
                                .executes(context -> status(context.getSource())))
                        .then(Commands.literal("clear")
                                .executes(context -> clear(context.getSource())))
                        .then(Commands.literal("load")
                                .then(Commands.argument("file", StringArgumentType.greedyString())
                                        .executes(context -> load(
                                                context.getSource(),
                                                StringArgumentType.getString(context, "file")))))
        );
    }

    private static int reload(CommandSourceStack source)
    {
        try
        {
            return success(source, BridgeState.reload());
        }
        catch (Exception exception)
        {
            return failure(source, exception);
        }
    }

    private static int load(CommandSourceStack source, String rawPath)
    {
        try
        {
            Path path;
            try
            {
                path = Path.of(rawPath);
            }
            catch (InvalidPathException exception)
            {
                throw new IllegalArgumentException("That is not a valid file path: " + rawPath);
            }
            if (!path.isAbsolute())
            {
                path = FMLPaths.GAMEDIR.get().resolve(path);
            }
            return success(source, BridgeState.load(path));
        }
        catch (Exception exception)
        {
            return failure(source, exception);
        }
    }

    private static int status(CommandSourceStack source)
    {
        source.sendSuccess(() -> Component.literal(BridgeState.status()), false);
        return 1;
    }

    private static int clear(CommandSourceStack source)
    {
        try
        {
            return success(source, BridgeState.clear());
        }
        catch (Exception exception)
        {
            return failure(source, exception);
        }
    }

    private static int success(CommandSourceStack source, String message)
    {
        source.sendSuccess(() -> Component.literal(message), false);
        return 1;
    }

    private static int failure(CommandSourceStack source, Exception exception)
    {
        String message = exception.getMessage() == null ? exception.getClass().getSimpleName() : exception.getMessage();
        LOGGER.warn("Permanent Way overlay command failed: {}", message);
        source.sendFailure(Component.literal(message).withStyle(ChatFormatting.RED));
        return 0;
    }
}
