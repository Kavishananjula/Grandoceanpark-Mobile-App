import Constants from "expo-constants";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
    Dimensions,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { useCart } from "../../context/CartContext";
import FooterNav from "../../components/FooterNav";
import TopHeader from "../../components/TopHeader";

const { width: SCREEN_W } = Dimensions.get("window");

const API_HOST = (() => {
  const env = String(process.env.EXPO_PUBLIC_API_URL || "").trim();
  if (env) return env.replace(/\/$/, "");
  const host =
    Constants.expoGoConfig?.debuggerHost ||
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    "";
  const ip = String(host).split(":")[0];
  return ip ? `http://${ip}:4000` : "http://localhost:4000";
})();

type CategoryItemApiRow = {
  id: number;
  subcategory_id?: number | null;
  title: string;
  description?: string;
  price: number;
  image: string;
  sort: number;
  enabled?: number;
  allow_half?: number;
  allow_full?: number;
  addons?: { label: string; price: number; enabled?: boolean }[];
};

type SubcategoryApiRow = {
  id: number;
  category_id: number;
  label: string;
  image: string;
  sort: number;
  enabled: number;
};

type CategoryItem = {
  id: number;
  menuCode?: string;
  name: string;
  desc: string;
  price: number;
  image: string;
  subcategoryId: number | null;
  allowHalf: boolean;
  allowFull: boolean;
  addons: { label: string; price: number; enabled?: boolean }[];
};

export default function CategoryPage() {
  const params = useLocalSearchParams<{ id?: string }>();
  const slug = String(params.id || "").trim();
  const [items, setItems] = useState<CategoryItem[]>([]);
  const [categoryLabel, setCategoryLabel] = useState("Category");
  const [categoryImage, setCategoryImage] = useState<string>("");
  const [useSubcategories, setUseSubcategories] = useState(false);
  const [subcategories, setSubcategories] = useState<SubcategoryApiRow[]>([]);
  const [selectedSub, setSelectedSub] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const { addItem, restaurantId, restaurantName: ctxRestaurantName, customerName, customerPhone } =
    useCart();

  const [openItemId, setOpenItemId] = useState<number | null>(null);
  const [draftQty, setDraftQty] = useState<
    Record<number, { half: number; full: number }>
  >({});

  const toAbs = useMemo(() => {
    return (raw: string) => {
      const v = String(raw || "").trim();
      if (!v) return "";
      if (/^https?:\/\//i.test(v)) return v;
      return `${API_HOST}${v.startsWith("/") ? "" : "/"}${v}`;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!slug) {
        setItems([]);
        setCategoryLabel("Category");
        setCategoryImage("");
        setUseSubcategories(false);
        setSubcategories([]);
        setSelectedSub("");
        return;
      }
      setLoading(true);
      try {
        const rid = restaurantId ? `&restaurant_id=${restaurantId}` : "";
        const res = await fetch(
          `${API_HOST}/api/categories/slug/${encodeURIComponent(slug)}/items?t=${Date.now()}${rid}`,
        );
        if (!res.ok) {
          const msg = await res.text().catch(() => "");
          throw new Error(msg || `HTTP ${res.status}`);
        }
        const data = await res.json();
        const cat = data?.category || {};
        const useSubs = Number(cat?.use_subcategories || 0) > 0;
        const nextSubcats: SubcategoryApiRow[] = Array.isArray(
          data?.subcategories,
        )
          ? data.subcategories
          : [];
        const nextItems: CategoryItem[] = (data?.items || []).map(
          (r: CategoryItemApiRow) => ({
            id: Number(r.id),
            menuCode: String((r as any).menuCode || (r as any).menu_code || r.id),
            name: String(r.title || ""),
            desc: String(r.description || ""),
            price: Number(r.price || 0),
            image: toAbs(String(r.image || "")),
            subcategoryId:
              r.subcategory_id === undefined || r.subcategory_id === null
                ? null
                : Number(r.subcategory_id),
            allowHalf: Number(r.allow_half || 0) > 0,
            allowFull: Number(r.allow_full ?? 1) > 0,
            addons: Array.isArray(r.addons) ? r.addons : [],
          }),
        );
        if (!cancelled) {
          setItems(nextItems);
          setCategoryLabel(String(cat?.label || slug));
          setCategoryImage(toAbs(String(cat?.image || "")));
          setUseSubcategories(useSubs);
          setSubcategories(nextSubcats);
          setSelectedSub("");
        }
      } catch {
        if (!cancelled) {
          setItems([]);
          setCategoryLabel(slug || "Category");
          setCategoryImage("");
          setUseSubcategories(false);
          setSubcategories([]);
          setSelectedSub("");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, toAbs, restaurantId]);

  useEffect(() => {
    let cancelled = false;
    async function loadFiltered() {
      if (!slug) return;
      if (!useSubcategories) return;
      setLoading(true);
      try {
        const rid = restaurantId ? `&restaurant_id=${restaurantId}` : "";
        const base = `${API_HOST}/api/categories/slug/${encodeURIComponent(slug)}/items?t=${Date.now()}${rid}`;
        const url = selectedSub
          ? `${base}&sub=${encodeURIComponent(selectedSub)}`
          : base;
        const res = await fetch(url);
        if (!res.ok) {
          const msg = await res.text().catch(() => "");
          throw new Error(msg || `HTTP ${res.status}`);
        }
        const data = await res.json();
        const nextItems: CategoryItem[] = (data?.items || []).map(
          (r: CategoryItemApiRow) => ({
            id: Number(r.id),
            menuCode: String((r as any).menuCode || (r as any).menu_code || r.id),
            name: String(r.title || ""),
            desc: String(r.description || ""),
            price: Number(r.price || 0),
            image: toAbs(String(r.image || "")),
            subcategoryId:
              r.subcategory_id === undefined || r.subcategory_id === null
                ? null
                : Number(r.subcategory_id),
            allowHalf: Number(r.allow_half || 0) > 0,
            allowFull: Number(r.allow_full ?? 1) > 0,
            addons: Array.isArray(r.addons) ? r.addons : [],
          }),
        );
        if (!cancelled) setItems(nextItems);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadFiltered();
    return () => {
      cancelled = true;
    };
  }, [slug, selectedSub, useSubcategories, toAbs, restaurantId]);

  const showSubcats = useSubcategories && subcategories.length > 0;
  const displayName = useMemo(() => {
    const name = String(customerName || "").trim();
    if (name) return name.split(" ")[0];
    const phone = String(customerPhone || "").trim();
    if (phone) return phone;
    return "User";
  }, [customerName, customerPhone]);

  return (
    <View style={styles.root}>
      <TopHeader
        title={displayName}
        showBack={false}
        showSearch
        showCart={false}
        simpleHome
        restaurantName={ctxRestaurantName || "Eats"}
      />

      {/* Category Banner */}
      {categoryImage ? (
        <View style={styles.heroContainer}>
          <Image
            source={{ uri: categoryImage }}
            style={styles.heroImage}
            resizeMode="cover"
          />
        </View>
      ) : null}

      {/* Subcategory Filter */}
      {showSubcats && (
        <View style={styles.subcategorySection}>
          <Text style={styles.subcategoryLabel}>Filter by:</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subcategoryList}
          >
            <Pressable
              style={[
                styles.subcatChip,
                !selectedSub && styles.subcatChipActive,
              ]}
              onPress={() => setSelectedSub("")}
            >
              <Text
                style={[
                  styles.subcatChipText,
                  !selectedSub && styles.subcatChipTextActive,
                ]}
              >
                All
              </Text>
            </Pressable>
            {subcategories.map((s) => {
              const active = selectedSub === String(s.id);
              return (
                <Pressable
                  key={s.id}
                  style={[styles.subcatChip, active && styles.subcatChipActive]}
                  onPress={() => setSelectedSub(String(s.id))}
                >
                  <Text
                    style={[
                      styles.subcatChipText,
                      active && styles.subcatChipTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {s.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Items Grid */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 && !loading ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No Items Yet</Text>
            <Text style={styles.emptySub}>
              Items added in the admin panel will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.itemsGrid}>
            {items.map((item, index) => {
              const portionLabel =
                item.allowHalf && item.allowFull
                  ? "Half / Full"
                  : item.allowHalf
                    ? "Half"
                    : item.allowFull
                      ? "Full"
                      : "";
              const hasAddons =
                Array.isArray(item.addons) && item.addons.length > 0;
              const open = openItemId === item.id;
              const qty = draftQty[item.id] || { half: 0, full: 0 };
              const showPanel = open && (item.allowHalf || item.allowFull);
              const unitFull = Math.round(Number(item.price || 0));
              const unitHalf = Math.round(Number(item.price || 0) * 0.6);
              const canAdd =
                (item.allowFull ? qty.full : 0) +
                  (item.allowHalf ? qty.half : 0) >
                0;
              return (
                <Animated.View entering={FadeInUp.duration(500).delay(index * 60).springify()} key={item.id} style={styles.menuCard}>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: "/dish/[id]",
                        params: { id: String(item.id), slug },
                      })
                    }
                  >
                    <Image
                      source={{ uri: item.image }}
                      style={styles.menuImage}
                    />
                    {portionLabel ? (
                      <View style={styles.menuBadge}>
                        <Text style={styles.menuBadgeText}>{portionLabel}</Text>
                      </View>
                    ) : null}
                    {hasAddons && (
                      <View style={styles.addonBadge}>
                        <Text style={styles.addonBadgeText}>
                          +{item.addons.length} Add-ons
                        </Text>
                      </View>
                    )}
                    <View style={styles.menuInfo}>
                      <Text style={styles.menuName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      {item.desc ? (
                        <Text style={styles.menuDesc} numberOfLines={1}>
                          {item.desc}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>

                  <View style={styles.menuBottomWrap}>
                    <View style={styles.menuBottom}>
                      <Text style={styles.menuPrice}>
                        Rs {item.price.toFixed(0)}
                      </Text>
                      <Pressable
                        style={styles.addBtnSmall}
                        onPress={() => {
                          setOpenItemId((prev) =>
                            prev === item.id ? null : item.id,
                          );
                          setDraftQty((prev) => {
                            if (prev[item.id]) return prev;
                            return {
                              ...prev,
                              [item.id]: {
                                half: !item.allowFull && item.allowHalf ? 1 : 0,
                                full: item.allowFull ? 1 : 0,
                              },
                            };
                          });
                        }}
                      >
                        <Text style={styles.addBtnTextSmall}>
                          {open ? "Close" : "Add +"}
                        </Text>
                      </Pressable>
                    </View>

                    {showPanel ? (
                      <View style={styles.inlinePanel}>
                        {item.allowHalf ? (
                          <View style={styles.inlineRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.inlinePortion}>Half</Text>
                              <Text style={styles.inlinePrice}>
                                Rs {unitHalf}
                              </Text>
                            </View>
                            <View style={styles.inlineQty}>
                              <Pressable
                                onPress={() =>
                                  setDraftQty((prev) => ({
                                    ...prev,
                                    [item.id]: {
                                      ...qty,
                                      half: Math.max(0, qty.half - 1),
                                    },
                                  }))
                                }
                                style={[
                                  styles.inlineQtyBtn,
                                  { opacity: qty.half === 0 ? 0.5 : 1 },
                                ]}
                              >
                                <Text style={styles.inlineQtyText}>−</Text>
                              </Pressable>
                              <Text style={styles.inlineQtyVal}>
                                {qty.half}
                              </Text>
                              <Pressable
                                onPress={() =>
                                  setDraftQty((prev) => ({
                                    ...prev,
                                    [item.id]: { ...qty, half: qty.half + 1 },
                                  }))
                                }
                                style={styles.inlineQtyBtn}
                              >
                                <Text style={styles.inlineQtyText}>+</Text>
                              </Pressable>
                            </View>
                          </View>
                        ) : null}

                        {item.allowFull ? (
                          <View
                            style={[
                              styles.inlineRow,
                              item.allowHalf && styles.inlineRowBorder,
                            ]}
                          >
                            <View style={{ flex: 1 }}>
                              <Text style={styles.inlinePortion}>Full</Text>
                              <Text style={styles.inlinePrice}>
                                Rs {unitFull}
                              </Text>
                            </View>
                            <View style={styles.inlineQty}>
                              <Pressable
                                onPress={() =>
                                  setDraftQty((prev) => ({
                                    ...prev,
                                    [item.id]: {
                                      ...qty,
                                      full: Math.max(0, qty.full - 1),
                                    },
                                  }))
                                }
                                style={[
                                  styles.inlineQtyBtn,
                                  { opacity: qty.full === 0 ? 0.5 : 1 },
                                ]}
                              >
                                <Text style={styles.inlineQtyText}>−</Text>
                              </Pressable>
                              <Text style={styles.inlineQtyVal}>
                                {qty.full}
                              </Text>
                              <Pressable
                                onPress={() =>
                                  setDraftQty((prev) => ({
                                    ...prev,
                                    [item.id]: { ...qty, full: qty.full + 1 },
                                  }))
                                }
                                style={styles.inlineQtyBtn}
                              >
                                <Text style={styles.inlineQtyText}>+</Text>
                              </Pressable>
                            </View>
                          </View>
                        ) : null}

                        <Pressable
                          style={[
                            styles.inlineAddBtn,
                            { opacity: canAdd ? 1 : 0.6 },
                          ]}
                          onPress={() => {
                            if (!canAdd) return;
                          const baseId = `menu-${item.id}`;
                          const menuCode = item.menuCode || String(item.id);
                          if (item.allowHalf && qty.half > 0) {
                            addItem({
                              id: baseId,
                              menuCode,
                              name: `${item.name} (HALF)`,
                                price: unitHalf,
                                image: item.image,
                                desc: item.desc,
                                portion: "half",
                                quantity: qty.half,
                              });
                            }
                            if (item.allowFull && qty.full > 0) {
                            addItem({
                              id: baseId,
                              menuCode,
                              name: `${item.name} (FULL)`,
                                price: unitFull,
                                image: item.image,
                                desc: item.desc,
                                portion: "full",
                                quantity: qty.full,
                              });
                            }
                            setOpenItemId(null);
                            setDraftQty((prev) => ({
                              ...prev,
                              [item.id]: {
                                half: 0,
                                full: item.allowFull ? 1 : 0,
                              },
                            }));
                          }}
                        >
                          <Text style={styles.inlineAddText}>Add to Cart</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                </Animated.View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <FooterNav />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFF8F0",
  },
  orangeHeaderWrap: {
    backgroundColor: "#E07B3A",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: 16,
    paddingBottom: 16,
    overflow: "hidden",
  },
  headerBgBlob1: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "rgba(255,255,255,0.12)",
    top: -28,
    left: -30,
  },
  headerBgBlob2: {
    position: "absolute",
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: "rgba(255,255,255,0.08)",
    top: 18,
    right: -20,
  },
  headerContentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 12,
  },
  profileBoxWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 20,
    gap: 8,
    flex: 1,
  },
  profileIconRound: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  backText: { color: "#E07B3A", fontSize: 22, fontWeight: "800", marginTop: -1 },
  headerNameCol: { flex: 1 },
  helloTxt: { fontSize: 12, color: "rgba(255,255,255,0.85)", fontWeight: "600" },
  profileNameTxt: { fontSize: 18, color: "#FFFFFF", fontWeight: "900", marginTop: -1 },
  headerRestaurantPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    maxWidth: 170,
  },
  headerPillText: { fontSize: 12, fontWeight: "800", color: "#1b2b3a" },
  searchBarBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    height: 46,
    borderRadius: 23,
    paddingHorizontal: 16,
    gap: 10,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  searchBarInput: {
    flex: 1,
    height: "100%",
    fontSize: 14,
    color: "#1b2b3a",
    fontWeight: "600",
  },

  heroContainer: {
    width: SCREEN_W,
    marginTop: 8,
    overflow: "hidden",
    backgroundColor: "#E8E8E8",
  },
  heroImage: {
    width: SCREEN_W,
    height: Math.min(240, Math.round(SCREEN_W * 0.48)),
  },

  subcategorySection: {
    marginTop: 16,
  },
  subcategoryLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: "#6B5B45",
    marginBottom: 8,
    marginHorizontal: 16,
    letterSpacing: 0.5,
  },
  subcategoryList: {
    paddingHorizontal: 16,
    gap: 10,
  },
  subcatChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#F0E6D8",
  },
  subcatChipActive: {
    backgroundColor: "#E07B3A",
    borderColor: "#E07B3A",
  },
  subcatChipText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B5B45",
    letterSpacing: 0.3,
  },
  subcatChipTextActive: {
    color: "#FFFFFF",
  },

  itemsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 16,
    gap: 12,
  },

  menuCard: {
    width: (SCREEN_W - 48) / 2,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#F0E6D8",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  menuImage: {
    width: "100%",
    height: 120,
  },

  menuBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "rgba(224,123,58,0.92)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  menuBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
  },

  menuInfo: {
    padding: 12,
    gap: 4,
  },
  menuBottomWrap: {
    paddingHorizontal: 12,
    paddingBottom: 12,
  },

  menuName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1b2b3a",
  },

  menuDesc: {
    fontSize: 11,
    color: "#9A8878",
    marginTop: 2,
  },

  menuBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },

  menuPrice: {
    fontSize: 15,
    fontWeight: "900",
    color: "#E07B3A",
  },

  addBtnSmall: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "#E07B3A",
    shadowColor: "#E07B3A",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },

  addBtnTextSmall: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
  },

  addonBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "rgba(200,131,42,0.92)",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },
  addonBadgeText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "800",
  },

  inlinePanel: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F5EDDF",
    gap: 10,
  },
  inlineRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  inlineRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F5EDDF",
    paddingBottom: 10,
    marginBottom: 2,
  },
  inlinePortion: { fontSize: 13, fontWeight: "900", color: "#1b2b3a" },
  inlinePrice: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: "800",
    color: "#9A8878",
  },
  inlineQty: { flexDirection: "row", alignItems: "center", gap: 10 },
  inlineQtyBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFF3E6",
    borderWidth: 1,
    borderColor: "#F0E6D8",
    alignItems: "center",
    justifyContent: "center",
  },
  inlineQtyText: { fontSize: 18, fontWeight: "900", color: "#E07B3A" },
  inlineQtyVal: {
    minWidth: 18,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "900",
    color: "#1b2b3a",
  },
  inlineAddBtn: {
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E07B3A",
  },
  inlineAddText: { color: "#FFFFFF", fontWeight: "900", fontSize: 13 },

  pickerOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.18)",
  },
  pickerSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 14,
    borderTopWidth: 1,
    borderColor: "#F0E6D8",
  },
  pickerTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  pickerImg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
  },
  pickerName: { fontSize: 14, fontWeight: "900", color: "#1b2b3a" },
  pickerMeta: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: "700",
    color: "#9A8878",
  },
  pickerClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF3E6",
    borderWidth: 1,
    borderColor: "#F0E6D8",
  },
  pickerCloseText: {
    fontSize: 18,
    fontWeight: "900",
    color: "#1b2b3a",
    marginTop: -1,
  },
  pickerRow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  pickerPills: { flexDirection: "row", gap: 8, flex: 1, flexWrap: "wrap" },
  pickerPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#F0E6D8",
  },
  pickerPillActive: { backgroundColor: "#E07B3A", borderColor: "#E07B3A" },
  pickerPillText: { fontSize: 12, fontWeight: "800", color: "#6B5B45" },
  pickerPillTextActive: { color: "#FFFFFF" },
  pickerQty: { flexDirection: "row", alignItems: "center", gap: 10 },
  pickerQtyBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFF3E6",
    borderWidth: 1,
    borderColor: "#F0E6D8",
    alignItems: "center",
    justifyContent: "center",
  },
  pickerQtyBtnText: { fontSize: 18, fontWeight: "900", color: "#E07B3A" },
  pickerQtyVal: {
    minWidth: 18,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "900",
    color: "#1b2b3a",
  },
  pickerAddBtn: {
    marginTop: 12,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E07B3A",
  },
  pickerAddText: { color: "#FFFFFF", fontWeight: "900", fontSize: 14 },

  emptyContainer: {
    flex: 1,
    padding: 60,
    alignItems: "center",
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1b2b3a",
    marginTop: 12,
    marginBottom: 4,
  },

  emptySub: {
    fontSize: 14,
    color: "#9A8878",
    textAlign: "center",
    lineHeight: 22,
  },
});
