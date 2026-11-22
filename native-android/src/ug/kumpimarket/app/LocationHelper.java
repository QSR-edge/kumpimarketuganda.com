package ug.kumpimarket.app;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class LocationHelper {
    private static final String PREFS_NAME = "kumpi_device_location";
    private static final String KEY_DISTRICT = "district";
    private static final String KEY_SOURCE = "source";

    public static class DistrictCoord {
        public final String name;
        public final double lat;
        public final double lng;

        public DistrictCoord(String name, double lat, double lng) {
            this.name = name;
            this.lat = lat;
            this.lng = lng;
        }
    }

    public static class DetectionResult {
        public final String district;
        public final String source; // "gps" | "network"

        public DetectionResult(String district, String source) {
            this.district = district;
            this.source = source;
        }
    }

    public static final DistrictCoord[] UGANDA_COORDS = new DistrictCoord[]{
            new DistrictCoord("Kampala Capital City", 0.3476, 32.5825),
            new DistrictCoord("Wakiso", 0.4044, 32.4811),
            new DistrictCoord("Mukono", 0.3544, 32.7553),
            new DistrictCoord("Entebbe", 0.0512, 32.4637),
            new DistrictCoord("Masaka City", -0.3411, 31.7361),
            new DistrictCoord("Luweero", 0.8492, 32.4731),
            new DistrictCoord("Mpigi", 0.2255, 32.3136),
            new DistrictCoord("Mityana", 0.4019, 32.0428),
            new DistrictCoord("Mubende", 0.5585, 31.3949),
            new DistrictCoord("Kayunga", 0.7025, 32.8886),

            new DistrictCoord("Lira City", 2.2472, 32.9000),
            new DistrictCoord("Gulu City", 2.7747, 32.2990),
            new DistrictCoord("Arua City", 3.0303, 30.9073),
            new DistrictCoord("Kitgum", 3.2783, 32.8867),
            new DistrictCoord("Apac", 1.9756, 32.5386),
            new DistrictCoord("Oyam", 2.3811, 32.5008),
            new DistrictCoord("Dokolo", 1.9189, 33.1764),
            new DistrictCoord("Nebbi", 2.4783, 31.0889),
            new DistrictCoord("Koboko", 3.4144, 30.9600),
            new DistrictCoord("Moroto", 2.5345, 34.6666),
            new DistrictCoord("Kotido", 2.9806, 34.1331),

            new DistrictCoord("Jinja City", 0.4428, 33.2039),
            new DistrictCoord("Mbale City", 1.0784, 34.1754),
            new DistrictCoord("Soroti City", 1.7146, 33.6111),
            new DistrictCoord("Tororo", 0.6928, 34.1809),
            new DistrictCoord("Iganga", 0.6094, 33.4686),
            new DistrictCoord("Busia", 0.4681, 34.0908),
            new DistrictCoord("Kamuli", 0.9472, 33.1197),
            new DistrictCoord("Kapchorwa", 1.3917, 34.4506),
            new DistrictCoord("Kumi", 1.4889, 33.9358),

            new DistrictCoord("Mbarara City", -0.6072, 30.6545),
            new DistrictCoord("Fort Portal City", 0.6545, 30.2744),
            new DistrictCoord("Kabale", -1.2486, 29.9892),
            new DistrictCoord("Kasese", 0.1833, 30.0833),
            new DistrictCoord("Hoima City", 1.4331, 31.3524),
            new DistrictCoord("Bushenyi", -0.5422, 30.1878),
            new DistrictCoord("Masindi", 1.6744, 31.7150),
            new DistrictCoord("Ntungamo", -0.8794, 30.2642),
            new DistrictCoord("Kisoro", -1.2825, 29.6850),
            new DistrictCoord("Rukungiri", -0.8411, 29.9419)
    };

    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double r = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2.0) * Math.sin(dLat / 2.0)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2.0) * Math.sin(dLon / 2.0);
        double c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));
        return r * c;
    }

    public static String findNearestDistrict(double lat, double lng, double maxDistanceKm) {
        DistrictCoord best = UGANDA_COORDS[0];
        double minDist = haversineKm(lat, lng, best.lat, best.lng);
        for (int i = 1; i < UGANDA_COORDS.length; i++) {
            DistrictCoord cand = UGANDA_COORDS[i];
            double d = haversineKm(lat, lng, cand.lat, cand.lng);
            if (d < minDist) {
                minDist = d;
                best = cand;
            }
        }
        return minDist <= maxDistanceKm ? best.name : null;
    }

    public static String normalizeDistrict(String d) {
        if (d == null) return "";
        return d.toLowerCase(Locale.US)
                .replaceAll("\\b(city|capital|district)\\b", "")
                .replaceAll("\\s+", " ")
                .trim();
    }

    public static boolean isSameDistrict(String d1, String d2) {
        if (d1 == null || d2 == null) return false;
        String n1 = normalizeDistrict(d1);
        String n2 = normalizeDistrict(d2);
        if (n1.isEmpty() || n2.isEmpty()) return false;
        return n1.equals(n2) || n1.contains(n2) || n2.contains(n1);
    }

    public static boolean hasLocationPermission(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        return ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    public static void saveLocation(Context ctx, String district, String source) {
        if (district == null || district.trim().isEmpty()) return;
        ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
                .putString(KEY_DISTRICT, district.trim())
                .putString(KEY_SOURCE, source != null ? source : "network")
                .apply();
    }

    public static String loadSavedDistrict(Context ctx) {
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_DISTRICT, "Kampala Capital City");
    }

    public static String loadSavedSource(Context ctx) {
        return ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_SOURCE, "default");
    }

    /**
     * Detects device district via Android LocationManager (GPS/Network) first,
     * falling back to fast IP geolocation, then saved/default Kampala Capital City.
     */
    public static DetectionResult detectDeviceLocationAuto(Context ctx) {
        // 1. Android device GPS / network provider last-known coordinates
        if (hasLocationPermission(ctx)) {
            try {
                LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
                if (lm != null) {
                    Location bestLoc = null;
                    for (String prov : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER}) {
                        try {
                            Location l = lm.getLastKnownLocation(prov);
                            if (l != null && (bestLoc == null || l.getTime() > bestLoc.getTime())) {
                                bestLoc = l;
                            }
                        } catch (SecurityException ignored) {
                        }
                    }
                    if (bestLoc != null) {
                        String nearest = findNearestDistrict(bestLoc.getLatitude(), bestLoc.getLongitude(), 800.0);
                        if (nearest != null) {
                            saveLocation(ctx, nearest, "gps");
                            return new DetectionResult(nearest, "gps");
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }

        // 2. Network IP geolocation fallback (matches web detectDeviceLocationAuto)
        try {
            HttpURLConnection conn = (HttpURLConnection) new URL("https://get.geojs.io/v1/ip/geo.json").openConnection();
            conn.setConnectTimeout(1800);
            conn.setReadTimeout(2000);
            conn.setRequestProperty("Accept", "application/json");
            int code = conn.getResponseCode();
            if (code >= 200 && code < 300) {
                StringBuilder sb = new StringBuilder();
                try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line);
                }
                JSONObject json = new JSONObject(sb.toString());
                double lat = Double.parseDouble(json.optString("latitude", "NaN"));
                double lng = Double.parseDouble(json.optString("longitude", "NaN"));
                if (!Double.isNaN(lat) && !Double.isNaN(lng)) {
                    String nearest = findNearestDistrict(lat, lng, 800.0);
                    if (nearest != null) {
                        saveLocation(ctx, nearest, "network");
                        return new DetectionResult(nearest, "network");
                    }
                }
            }
            conn.disconnect();
        } catch (Exception ignored) {
        }

        // 3. Fallback to saved district or Kampala Capital City
        String saved = loadSavedDistrict(ctx);
        if (saved == null || saved.trim().isEmpty()) saved = "Kampala Capital City";
        return new DetectionResult(saved, "network");
    }
}
