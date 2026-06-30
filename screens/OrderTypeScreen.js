import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Dimensions, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";

export default function OrderTypeScreen({ onSelect }) {
  const options = [
    {
      id: "delivery",
      title: "Delivery",
      subtitle: "Fast to your door",
      icon: "motorbike",
      image: "https://images.unsplash.com/photo-1512058564366-c9e3c4a06c3c?q=80&w=600",
    },
    {
      id: "takeaway",
      title: "Takeaway",
      subtitle: "Order & pick up",
      icon: "shopping-outline",
      image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?q=80&w=600",
    },
    {
      id: "dinein",
      title: "Dine-In",
      subtitle: "Book a table with us",
      icon: "silverware-fork-knife",
      image: "https://images.unsplash.com/photo-1414235077428-338988a2e8c0?q=80&w=600",
    },
  ];

  return (
    <View style={styles.container}>
      <Animated.View entering={FadeInUp.duration(600)} style={styles.header}>
        <Text style={styles.title}>Where would you</Text>
        <Text style={styles.titleHighlight}>like to eat?</Text>
        <Text style={styles.subtitle}>Select your preferred service to explore our menu</Text>
      </Animated.View>

      <View style={styles.cardsContainer}>
        {options.map((opt, index) => (
          <Animated.View
            key={opt.id}
            entering={FadeInDown.delay(index * 150).springify()}
            style={{ width: "100%", alignItems: "center", marginBottom: 16 }}
          >
            <Pressable
              onPress={() => onSelect(opt.id)}
              style={({ pressed }) => [
                styles.card,
                pressed && { transform: [{ scale: 0.96 }] }
              ]}
            >
              <Image source={{ uri: opt.image }} style={styles.cardBg} contentFit="cover" />
              <View style={styles.overlay} />
              
              <View style={styles.cardContent}>
                <View style={styles.iconBox}>
                  <MaterialCommunityIcons name={opt.icon} size={28} color="#1b2b3a" />
                </View>
                <View style={styles.textContainer}>
                  <Text style={styles.cardTitle}>{opt.title}</Text>
                  <Text style={styles.cardSubtitle}>{opt.subtitle}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={24} color="#fff" />
              </View>
            </Pressable>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1b2b3a",
    paddingHorizontal: 20,
    paddingTop: 80,
  },
  header: {
    marginBottom: 40,
  },
  title: {
    fontSize: 32,
    fontWeight: "300",
    color: "#fff",
  },
  titleHighlight: {
    fontSize: 36,
    fontWeight: "900",
    color: "#f2c66d",
    marginTop: -4,
  },
  subtitle: {
    marginTop: 10,
    fontSize: 14,
    color: "#aeb7b1",
    fontWeight: "500",
  },
  cardsContainer: {
    flex: 1,
  },
  card: {
    width: "100%",
    height: 140,
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 8,
  },
  cardBg: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(27,43,58,0.6)",
  },
  cardContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#f2c66d",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  textContainer: {
    flex: 1,
    marginLeft: 20,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#fff",
  },
  cardSubtitle: {
    fontSize: 13,
    color: "#e1e4e2",
    fontWeight: "500",
    marginTop: 4,
  },
});
