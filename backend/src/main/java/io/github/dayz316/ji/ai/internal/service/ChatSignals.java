package io.github.dayz316.ji.ai.internal.service;

import io.lettuce.core.*;
import io.lettuce.core.api.StatefulRedisConnection;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

/** Redis carries wakeups only. Committed PostgreSQL events remain the source of truth. */
@Service
public class ChatSignals implements AutoCloseable {
    private static final Logger LOG=LoggerFactory.getLogger(ChatSignals.class);
    private static final int MAX_PENDING=1024;
    private final Map<UUID,Set<Subscription>> listeners=new HashMap<>();
    private final LinkedHashMap<UUID,String> pending=new LinkedHashMap<>();
    private final ExecutorService workers=Executors.newVirtualThreadPerTaskExecutor();
    private final RedisClient client;
    private final String key;
    private final String origin=UUID.randomUUID().toString();
    private volatile boolean closed,publisherHealthy,readerHealthy;
    private volatile int subscriptions;
    private volatile StatefulRedisConnection<String,String> readerConnection,publisherConnection;

    public ChatSignals(@Value("${AI_CHAT_STREAM_ENABLED:false}") boolean enabled,
        @Value("${AI_CHAT_STREAM_NAMESPACE:}") String namespace,@Value("${REDIS_URL:}") String url) {
        if(enabled&&(url.isBlank()||namespace.isBlank()||!namespace.matches("[a-zA-Z0-9:_-]+")))
            throw new IllegalArgumentException("启用 AI 流式中转需要 Redis URL 和独立环境命名空间");
        key=namespace+":ai:chat-wakeups:v1";
        RedisURI uri=null;
        if(enabled) {
            try { uri=RedisURI.create(url); uri.setTimeout(Duration.ofSeconds(2)); }
            catch(IllegalArgumentException ex) { throw new IllegalArgumentException("AI 流式中转 Redis URL 无效"); }
        }
        client=enabled?RedisClient.create(uri):null;
        if(client!=null) {
            client.setOptions(ClientOptions.builder().autoReconnect(false)
                .socketOptions(SocketOptions.builder().connectTimeout(Duration.ofMillis(500)).build()).build());
        }
    }
    @EventListener(ApplicationReadyEvent.class)
    public void start() {
        if(client!=null) { workers.submit(this::publishLoop); workers.submit(this::readLoop); }
    }
    public Subscription subscribe(UUID user) {
        var subscription=new Subscription(user);
        synchronized(listeners) {
            listeners.computeIfAbsent(user,id->new HashSet<>()).add(subscription);
            subscriptions++; listeners.notifyAll();
        }
        return subscription;
    }
    public long pollMillis() { return client!=null&&publisherHealthy&&readerHealthy?5000:200; }
    public void committed(UUID user,String cursor) {
        signal(user);
        if(client==null||closed) return;
        synchronized(pending) {
            if(!pending.containsKey(user)&&pending.size()>=MAX_PENDING) { publisherHealthy=false; return; }
            pending.merge(user,cursor,(a,b)->Long.parseLong(a)>=Long.parseLong(b)?a:b);
            pending.notifyAll();
        }
    }
    private void signal(UUID user) {
        List<Subscription> copy;
        synchronized(listeners) { copy=List.copyOf(listeners.getOrDefault(user,Set.of())); }
        for(var subscription:copy) subscription.signal();
    }
    public final class Subscription implements AutoCloseable {
        private final UUID user;
        private long revision;
        private boolean ended;
        private Subscription(UUID user) { this.user=user; }
        public synchronized long revision() { return revision; }
        private synchronized void signal() { revision++; notifyAll(); }
        public synchronized void await(long before,long millis) throws InterruptedException {
            if(!ended&&revision==before) wait(millis);
        }
        @Override public void close() {
            synchronized(this) { if(ended) return; ended=true; notifyAll(); }
            synchronized(listeners) {
                var group=listeners.get(user);
                if(group!=null) { group.remove(this); if(group.isEmpty()) listeners.remove(user); }
                subscriptions--; listeners.notifyAll();
                if(subscriptions==0&&readerConnection!=null) readerConnection.closeAsync();
            }
        }
    }
    private void publishLoop() {
        boolean reported=false;
        while(!closed) {
            UUID user=null; String cursor=null;
            try(var connection=client.connect()) {
                publisherConnection=connection;
                long start=System.nanoTime();
                connection.sync().ping(); publisherHealthy=true;
                LOG.info("AI chat stream connected; command round trip {}ms",(System.nanoTime()-start)/1_000_000);
                reported=false;
                long cleanup=0;
                while(!closed) {
                    synchronized(pending) {
                        if(pending.isEmpty()) pending.wait(30000);
                        if(closed) return;
                        if(!pending.isEmpty()) {
                            var next=pending.entrySet().iterator().next();
                            user=next.getKey(); cursor=next.getValue(); pending.remove(user);
                        }
                    }
                    if(user==null) { connection.sync().ping(); continue; }
                    connection.sync().xadd(key,new XAddArgs().maxlen(10000).exactTrimming(),
                        Map.of("user",user.toString(),"cursor",cursor,"origin",origin));
                    if(System.currentTimeMillis()-cleanup>3_600_000) {
                        connection.sync().xtrim(key,new XTrimArgs().minId((System.currentTimeMillis()-86_400_000)+"-0"));
                        connection.sync().expire(key,86400); cleanup=System.currentTimeMillis();
                    }
                    publisherHealthy=true; user=null; cursor=null;
                }
            } catch(InterruptedException ex) { Thread.currentThread().interrupt(); return; }
            catch(RuntimeException ex) {
                publisherHealthy=false;
                if(!reported&&!closed) { LOG.warn("AI chat stream publisher degraded: {}",ex.getClass().getSimpleName()); reported=true; }
                if(user!=null) synchronized(pending) {
                    if(pending.size()<MAX_PENDING||pending.containsKey(user)) pending.putIfAbsent(user,cursor);
                }
                if(!pause()) return;
            } finally { publisherConnection=null; }
        }
    }
    private void readLoop() {
        String cursor="0-0"; boolean reported=false;
        while(!closed) {
            try {
                synchronized(listeners) { while(!closed&&subscriptions==0) listeners.wait(); }
                if(closed) return;
                try(var connection=client.connect()) {
                    readerConnection=connection; connection.setTimeout(Duration.ofSeconds(35));
                    connection.sync().ping(); readerHealthy=true; reported=false;
                    while(!closed&&subscriptions>0) {
                        @SuppressWarnings("unchecked") // Lettuce's generic varargs contain only String stream offsets here.
                        var records=connection.sync().xread(XReadArgs.Builder.block(30000).count(100),XReadArgs.StreamOffset.from(key,cursor));
                        if(records==null) continue;
                        for(var record:records) {
                            cursor=record.getId();
                            if(origin.equals(record.getBody().get("origin"))) continue;
                            try { signal(UUID.fromString(record.getBody().getOrDefault("user",""))); }
                            catch(IllegalArgumentException ignored) { /* Malformed wakeups never affect durable events. */ }
                        }
                    }
                }
            } catch(InterruptedException ex) { Thread.currentThread().interrupt(); return; }
            catch(RuntimeException ex) {
                if(subscriptions>0&&!closed) {
                    readerHealthy=false;
                    if(!reported) { LOG.warn("AI chat stream reader degraded: {}",ex.getClass().getSimpleName()); reported=true; }
                    if(!pause()) return;
                }
            } finally { readerConnection=null; }
        }
    }
    private boolean pause() {
        try { Thread.sleep(5000); return !closed; }
        catch(InterruptedException ex) { Thread.currentThread().interrupt(); return false; }
    }
    @Override public void close() {
        closed=true;
        synchronized(listeners) { listeners.notifyAll(); listeners.values().forEach(group->group.forEach(Subscription::signal)); }
        synchronized(pending) { pending.notifyAll(); }
        if(readerConnection!=null) readerConnection.closeAsync();
        if(publisherConnection!=null) publisherConnection.closeAsync();
        workers.shutdownNow();
        if(client!=null) client.shutdown();
    }
}
