import { MaterialIcons } from "@expo/vector-icons";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useCart } from "../context/CartContext";

export default function FoodCard({ food }) {
  const { addItem } = useCart();
  return (
    <View style={styles.card}>
      <View style={{ position: "relative" }}>
        <Image source={{ uri: food.image }} style={styles.image} />
        <View style={styles.badge} />
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {food.name}
      </Text>
      {food.desc ? (
        <Text style={styles.desc} numberOfLines={1}>
          {food.desc}
        </Text>
      ) : null}
      <View style={styles.row}>
        <Text style={styles.price}>Rs {food.price.toFixed(2)}</Text>
        <TouchableOpacity
          style={styles.addBtn}
          activeOpacity={0.8}
          onPress={() =>
            addItem({
              id: `menu-${food.id ?? food.name}`,
              name: food.name,
              price: Number(food.price),
              image: food.image,
              desc: food.desc,
            })
          }
        >
          <MaterialIcons name="add" size={20} color="#1b2b3a" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 14,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  image: {
    width: "100%",
    height: 120,
    borderRadius: 12,
  },
  name: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 8,
  },
  price: {
    color: "#1b2b3a",
    fontSize: 16,
    fontWeight: "700",
  },
  desc: {
    color: "#65727e",
    fontSize: 12,
    marginTop: 2,
  },
  row: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#f2c66d",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#fff",
    opacity: 0.9,
  },
});
