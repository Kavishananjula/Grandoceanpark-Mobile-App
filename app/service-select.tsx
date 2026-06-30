import { router, useLocalSearchParams } from "expo-router";
import ServiceSelectScreen from "../screens/ServiceSelectScreen";
import { useCart } from "../context/CartContext";
import { ENABLE_MULTI_RESTAURANT } from "../constants/appFeatures";

export default function ServiceSelectRoute() {
  const { customerName, setPendingOrderMeta, restaurantName: ctxRestaurantName } = useCart();
  const { restaurantName } = useLocalSearchParams<{ restaurantName?: string }>();

  const displayName =
    (typeof restaurantName === "string" && restaurantName.trim()
      ? restaurantName
      : ctxRestaurantName) || "Eats";

  return (
    <ServiceSelectScreen
      customerName={customerName}
      restaurantName={displayName}
      onBack={() => router.replace(ENABLE_MULTI_RESTAURANT ? "/restaurant-select" : "/home")}
      onSelect={(serviceId: "delivery" | "takeaway" | "dinein") => {
        setPendingOrderMeta({ orderType: serviceId, tableNo: null });
        router.replace({ pathname: "/home", params: { orderType: serviceId } });
      }}
    />
  );
}
