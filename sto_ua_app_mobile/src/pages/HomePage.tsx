import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BlueprintSheet, CarSide } from '../components/blueprints';
import { Card } from '../components/ui/elements';
import { colors, fonts, GUTTER, radius } from '../constants/design';

const HomePage = () => (
  <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
    <View style={styles.brand} accessible accessibilityLabel="STO.UA, маркетплейс СТО">
      <View style={styles.logo}>
        <Ionicons name="build" size={20} color={colors.ink} />
      </View>
      <View style={styles.brandText}>
        <Text style={styles.brandName}>STO.UA</Text>
        <Text style={styles.brandTag}>Маркетплейс СТО</Text>
      </View>
    </View>

    <Card raised style={styles.hero}>
      <View style={styles.heroMain}>
        <View style={styles.heroMeta}>
          <Text style={styles.heroMetaText}>Маркетплейс СТО</Text>
          <Text style={styles.heroMetaText}>Україна</Text>
        </View>

        <BlueprintSheet mark="01" caption={['Вид збоку · легковий авто', 'Розміри в мм']}>
          <CarSide title="Креслення легкового авто, вид збоку, з розмірами" />
        </BlueprintSheet>

        <Text style={styles.heroTitle} accessibilityRole="header">
          Знайдіть майстра, якому довірите авто
        </Text>
      </View>
    </Card>
  </ScrollView>
);

export default HomePage;

const styles = StyleSheet.create({
  flex: { width: '100%', flex: 1 },
  content: {
    gap: 16,
    padding: GUTTER,
    paddingBottom: 40,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  logo: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.base,
    backgroundColor: colors.accent,
  },
  brandText: {
    gap: 3,
  },
  brandName: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 26,
    letterSpacing: 0.3,
    color: colors.ink,
  },
  brandTag: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.textSubtle,
  },
  hero: {
    gap: 12,
    padding: 12,
  },
  heroMain: {
    gap: 18,
    paddingHorizontal: 4,
    paddingTop: 8,
    paddingBottom: 4,
  },
  heroMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroMetaText: {
    fontFamily: fonts.mono,
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.textSubtle,
  },
  heroTitle: {
    fontFamily: fonts.display,
    fontSize: 44,
    lineHeight: 46,
    color: colors.ink,
  },
});
