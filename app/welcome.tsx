import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

// Mevsimi otomatik algıla
const getCurrentSeason = () => {
  const month = new Date().getMonth() + 1; // 1-12
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
};

export default function WelcomeScreen() {
  const [step, setStep] = useState(1);
  const [gender, setGender] = useState<'male' | 'female' | null>(null);
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [wakeUpHour, setWakeUpHour] = useState('7');
  const [sleepHour, setSleepHour] = useState('23');
  const [season] = useState(getCurrentSeason());
  const [glassSize, setGlassSize] = useState('250');
  const [selectedGlassType, setSelectedGlassType] = useState<'small' | 'medium' | 'large' | 'bottle' | 'custom'>('medium');

  const calculateWaterNeeds = () => {
    const weightNum = parseFloat(weight);
    const ageNum = parseInt(age);

    if (isNaN(weightNum) || isNaN(ageNum) || weightNum <= 0 || ageNum <= 0) {
      Alert.alert('Hata', 'Lütfen geçerli değerler girin!');
      return null;
    }

    // Minimum su ihtiyacı hesaplama (temel metabolizma)
    // Minimum: Kilo x 30 ml
    const minimumWater = weightNum * 30;

    // İdeal su ihtiyacı hesaplama formülü
    let idealWater = 0;
    
    if (gender === 'male') {
      idealWater = weightNum * 35;
      // Yaşa göre ayarlama
      if (ageNum > 55) {
        idealWater *= 0.95;
      } else if (ageNum < 30) {
        idealWater *= 1.05;
      }
    } else {
      idealWater = weightNum * 31;
      // Yaşa göre ayarlama
      if (ageNum > 55) {
        idealWater *= 0.95;
      } else if (ageNum < 30) {
        idealWater *= 1.05;
      }
    }

    // Mevsime göre ayarlama
    switch (season) {
      case 'summer':
        idealWater *= 1.20; // Yaz: %20 artış
        break;
      case 'spring':
      case 'autumn':
        idealWater *= 1.10; // İlkbahar/Sonbahar: %10 artış
        break;
      case 'winter':
        idealWater *= 1.0; // Kış: Normal
        break;
    }

    return {
      minimum: Math.round(Math.max(1500, minimumWater)),
      ideal: Math.round(Math.max(2000, Math.min(4500, idealWater)))
    };
  };

  const getSeasonName = () => {
    switch (season) {
      case 'spring': return 'İlkbahar';
      case 'summer': return 'Yaz';
      case 'autumn': return 'Sonbahar';
      case 'winter': return 'Kış';
      default: return '';
    }
  };

  const handleComplete = async () => {
    const waterNeeds = calculateWaterNeeds();
    
    if (!waterNeeds) return;

    const wakeUpHourNum = parseInt(wakeUpHour);
    const sleepHourNum = parseInt(sleepHour);
    const glassSizeNum = parseInt(glassSize);

    if (isNaN(wakeUpHourNum) || isNaN(sleepHourNum) || 
        wakeUpHourNum < 0 || wakeUpHourNum > 23 || 
        sleepHourNum < 0 || sleepHourNum > 23) {
      Alert.alert('Hata', 'Lütfen geçerli saat değerleri girin (0-23 arası)!');
      return;
    }

    if (isNaN(glassSizeNum) || glassSizeNum <= 0) {
      Alert.alert('Hata', 'Lütfen geçerli bir bardak boyutu girin!');
      return;
    }

    const dailyGoalMinimum = Math.ceil(waterNeeds.minimum / glassSizeNum);
    const dailyGoalIdeal = Math.ceil(waterNeeds.ideal / glassSizeNum);

    try {
      await AsyncStorage.setItem('userProfile', JSON.stringify({
        gender,
        age: parseInt(age),
        weight: parseFloat(weight),
        minimumWater: waterNeeds.minimum,
        idealWater: waterNeeds.ideal,
        dailyGoalMinimum,
        dailyGoalIdeal,
        glassSize: glassSizeNum,
        wakeUpHour: wakeUpHourNum,
        sleepHour: sleepHourNum,
        season,
        setupCompleted: true,
      }));

      Alert.alert(
        'Profil Oluşturuldu! ✅',
        `📊 Su İhtiyacınız:\n\n` +
        `🔵 Minimum: ${waterNeeds.minimum} ml (${dailyGoalMinimum} × ${glassSizeNum}ml)\n` +
        `💚 İdeal: ${waterNeeds.ideal} ml (${dailyGoalIdeal} × ${glassSizeNum}ml)\n\n` +
        `${getSeasonEmoji()} Mevsim: ${getSeasonName()}\n` +
        `⏰ Uyanık Saatler: ${wakeUpHourNum}:00 - ${sleepHourNum}:00`,
        [{ text: 'Başla', onPress: () => router.replace('/(tabs)') }]
      );
    } catch (error) {
      Alert.alert('Hata', 'Profil kaydedilemedi!');
    }
  };

  const getSeasonEmoji = () => {
    switch (season) {
      case 'summer': return '☀️';
      case 'spring': return '🌸';
      case 'autumn': return '🍂';
      case 'winter': return '❄️';
      default: return '🌍';
    }
  };

  const renderStep1 = () => (
    <ThemedView style={styles.stepContainer}>
      <ThemedText type="title" style={styles.title}>Hoş Geldiniz! 💧</ThemedText>
      <ThemedText style={styles.description}>
        Size özel su ihtiyacınızı hesaplamak için birkaç soru soracağız.
      </ThemedText>

      <ThemedView style={styles.section}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>Cinsiyetiniz nedir?</ThemedText>
        
        <ThemedView style={styles.genderContainer}>
          <TouchableOpacity
            style={[
              styles.genderButton,
              gender === 'male' && styles.genderButtonSelected,
            ]}
            onPress={() => setGender('male')}
          >
            <ThemedText style={styles.genderEmoji}>👨</ThemedText>
            <ThemedText style={[
              styles.genderText,
              gender === 'male' && styles.genderTextSelected,
            ]}>
              Erkek
            </ThemedText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.genderButton,
              gender === 'female' && styles.genderButtonSelected,
            ]}
            onPress={() => setGender('female')}
          >
            <ThemedText style={styles.genderEmoji}>👩</ThemedText>
            <ThemedText style={[
              styles.genderText,
              gender === 'female' && styles.genderTextSelected,
            ]}>
              Kadın
            </ThemedText>
          </TouchableOpacity>
        </ThemedView>
      </ThemedView>

      <TouchableOpacity
        style={[styles.nextButton, !gender && styles.buttonDisabled]}
        onPress={() => gender && setStep(2)}
        disabled={!gender}
      >
        <ThemedText style={styles.buttonText}>Devam Et →</ThemedText>
      </TouchableOpacity>
    </ThemedView>
  );

  const renderStep2 = () => (
    <ThemedView style={styles.stepContainer}>
      <ThemedText type="title" style={styles.title}>Kişisel Bilgiler</ThemedText>
      <ThemedText style={styles.description}>
        Su ihtiyacınızı doğru hesaplamak için yaş ve kilonuzu girin.
      </ThemedText>

      <ThemedView style={styles.section}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>Yaşınız</ThemedText>
        <TextInput
          style={styles.input}
          placeholder="Örn: 25"
          placeholderTextColor="#999"
          keyboardType="number-pad"
          value={age}
          onChangeText={setAge}
          maxLength={3}
        />
      </ThemedView>

      <ThemedView style={styles.section}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>Kilonuz (kg)</ThemedText>
        <TextInput
          style={styles.input}
          placeholder="Örn: 70"
          placeholderTextColor="#999"
          keyboardType="decimal-pad"
          value={weight}
          onChangeText={setWeight}
          maxLength={5}
        />
      </ThemedView>

      <ThemedView style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.backButton]}
          onPress={() => setStep(1)}
        >
          <ThemedText style={styles.buttonText}>← Geri</ThemedText>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.nextButton, styles.flexButton, (!age || !weight) && styles.buttonDisabled]}
          onPress={() => setStep(3)}
          disabled={!age || !weight}
        >
          <ThemedText style={styles.buttonText}>Devam Et →</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    </ThemedView>
  );

  const renderStep3 = () => (
    <ThemedView style={styles.stepContainer}>
      <ThemedText type="title" style={styles.title}>Uyku Düzeniniz ⏰</ThemedText>
      <ThemedText style={styles.description}>
        Hatırlatmaları uyku saatlerinize göre ayarlayalım.
      </ThemedText>

      <ThemedView style={styles.section}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>Sabah Kaçta Uyanıyorsunuz?</ThemedText>
        <TextInput
          style={styles.input}
          placeholder="Örn: 7 (Saat 07:00)"
          placeholderTextColor="#999"
          keyboardType="number-pad"
          value={wakeUpHour}
          onChangeText={setWakeUpHour}
          maxLength={2}
        />
        <ThemedText style={styles.helperText}>0-23 arası saat değeri girin</ThemedText>
      </ThemedView>

      <ThemedView style={styles.section}>
        <ThemedText type="subtitle" style={styles.sectionTitle}>Akşam Kaçta Uyuyorsunuz?</ThemedText>
        <TextInput
          style={styles.input}
          placeholder="Örn: 23 (Saat 23:00)"
          placeholderTextColor="#999"
          keyboardType="number-pad"
          value={sleepHour}
          onChangeText={setSleepHour}
          maxLength={2}
        />
        <ThemedText style={styles.helperText}>0-23 arası saat değeri girin</ThemedText>
      </ThemedView>

      <ThemedView style={styles.infoBox}>
        <ThemedText style={styles.infoText}>
          🌍 Mevsim: {getSeasonName()}
        </ThemedText>
        <ThemedText style={styles.infoText}>
          💡 Su ihtiyacınız mevsime göre otomatik ayarlanacak.
        </ThemedText>
        <ThemedText style={styles.infoText}>
          🔔 Hatırlatmalar sadece uyanık olduğunuz saatlerde gelecek.
        </ThemedText>
      </ThemedView>

      <ThemedView style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.backButton]}
          onPress={() => setStep(2)}
        >
          <ThemedText style={styles.buttonText}>← Geri</ThemedText>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.nextButton, styles.flexButton, (!wakeUpHour || !sleepHour) && styles.buttonDisabled]}
          onPress={() => setStep(4)}
          disabled={!wakeUpHour || !sleepHour}
        >
          <ThemedText style={styles.buttonText}>Devam Et →</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    </ThemedView>
  );

  const renderStep4 = () => {
    const glassTypes = [
      { id: 'small', name: 'Küçük Bardak', size: 150, emoji: '🥤' },
      { id: 'medium', name: 'Orta Bardak', size: 250, emoji: '🥛' },
      { id: 'large', name: 'Büyük Bardak', size: 350, emoji: '🍺' },
      { id: 'bottle', name: 'Su Şişesi', size: 500, emoji: '🧴' },
      { id: 'custom', name: 'Özel Miktar', size: 0, emoji: '✏️' },
    ];

    const handleGlassSelect = (type: any) => {
      setSelectedGlassType(type.id);
      if (type.id !== 'custom') {
        setGlassSize(type.size.toString());
      } else {
        setGlassSize('');
      }
    };

    return (
      <ThemedView style={styles.stepContainer}>
        <ThemedText type="title" style={styles.title}>Su Kabınızı Seçin 🥤</ThemedText>
        <ThemedText style={styles.description}>
          Günlük takip için kullanacağınız kap boyutunu belirleyin.
        </ThemedText>

        <ThemedView style={styles.glassTypesContainer}>
          {glassTypes.map((type) => (
            <TouchableOpacity
              key={type.id}
              style={[
                styles.glassTypeButton,
                selectedGlassType === type.id && styles.glassTypeButtonSelected,
              ]}
              onPress={() => handleGlassSelect(type)}
            >
              <ThemedText style={styles.glassTypeEmoji}>{type.emoji}</ThemedText>
              <ThemedText style={[
                styles.glassTypeName,
                selectedGlassType === type.id && styles.glassTypeNameSelected,
              ]}>
                {type.name}
              </ThemedText>
              {type.size > 0 && (
                <ThemedText style={styles.glassTypeSize}>{type.size} ml</ThemedText>
              )}
            </TouchableOpacity>
          ))}
        </ThemedView>

        {selectedGlassType === 'custom' && (
          <ThemedView style={styles.section}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>Özel Miktar (ml)</ThemedText>
            <TextInput
              style={styles.input}
              placeholder="Örn: 300"
              placeholderTextColor="#999"
              keyboardType="number-pad"
              value={glassSize}
              onChangeText={setGlassSize}
              maxLength={4}
            />
            <ThemedText style={styles.helperText}>50-2000 ml arası bir değer girin</ThemedText>
          </ThemedView>
        )}

        <ThemedView style={styles.infoBox}>
          <ThemedText style={styles.infoText}>
            💡 Seçtiğiniz boyut günlük su takibinizde kullanılacak.
          </ThemedText>
          <ThemedText style={styles.infoText}>
            📊 Her gün kaç kap içtiğinizi kolayca sayabilirsiniz.
          </ThemedText>
        </ThemedView>

        <ThemedView style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.backButton]}
            onPress={() => setStep(3)}
          >
            <ThemedText style={styles.buttonText}>← Geri</ThemedText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.nextButton, styles.flexButton, !glassSize && styles.buttonDisabled]}
            onPress={handleComplete}
            disabled={!glassSize}
          >
            <ThemedText style={styles.buttonText}>Tamamla ✓</ThemedText>
          </TouchableOpacity>
        </ThemedView>
      </ThemedView>
    );
  };

  return (
    <ScrollView style={styles.container}>
      <ThemedView style={styles.content}>
        {/* İlerleme göstergesi */}
        <ThemedView style={styles.progressContainer}>
          <ThemedView style={[styles.progressDot, step >= 1 && styles.progressDotActive]} />
          <ThemedView style={[styles.progressLine, step >= 2 && styles.progressLineActive]} />
          <ThemedView style={[styles.progressDot, step >= 2 && styles.progressDotActive]} />
          <ThemedView style={[styles.progressLine, step >= 3 && styles.progressLineActive]} />
          <ThemedView style={[styles.progressDot, step >= 3 && styles.progressDotActive]} />
          <ThemedView style={[styles.progressLine, step >= 4 && styles.progressLineActive]} />
          <ThemedView style={[styles.progressDot, step >= 4 && styles.progressDotActive]} />
        </ThemedView>

        {step === 1 ? renderStep1() : step === 2 ? renderStep2() : step === 3 ? renderStep3() : renderStep4()}
      </ThemedView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingTop: 60,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  progressDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ddd',
  },
  progressDotActive: {
    backgroundColor: '#3b82f6',
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  progressLine: {
    width: 60,
    height: 2,
    backgroundColor: '#ddd',
    marginHorizontal: 10,
  },
  progressLineActive: {
    backgroundColor: '#3b82f6',
  },
  stepContainer: {
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    marginBottom: 15,
    textAlign: 'center',
    fontWeight: '800',
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
    marginBottom: 40,
    paddingHorizontal: 20,
    lineHeight: 24,
  },
  section: {
    width: '100%',
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    marginBottom: 20,
    textAlign: 'center',
  },
  genderContainer: {
    flexDirection: 'row',
    gap: 20,
    justifyContent: 'center',
  },
  genderButton: {
    width: 140,
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  genderButtonSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderColor: '#3b82f6',
  },
  genderEmoji: {
    fontSize: 48,
    marginBottom: 10,
  },
  genderText: {
    fontSize: 18,
    fontWeight: '600',
    opacity: 0.7,
  },
  genderTextSelected: {
    opacity: 1,
    color: '#3b82f6',
  },
  input: {
    width: '100%',
    padding: 18,
    borderRadius: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    fontSize: 18,
    textAlign: 'center',
    fontWeight: '600',
    color: '#000',
  },
  infoBox: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 15,
    borderRadius: 12,
    marginBottom: 30,
  },
  infoText: {
    fontSize: 13,
    textAlign: 'center',
    opacity: 0.8,
    marginBottom: 5,
  },
  helperText: {
    fontSize: 12,
    textAlign: 'center',
    opacity: 0.6,
    marginTop: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 15,
    width: '100%',
  },
  nextButton: {
    backgroundColor: '#3b82f6',
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    width: '100%',
    elevation: 5,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  backButton: {
    backgroundColor: '#6b7280',
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    flex: 1,
  },
  flexButton: {
    flex: 2,
  },
  buttonDisabled: {
    backgroundColor: '#d1d5db',
    opacity: 0.5,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  glassTypesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 15,
    justifyContent: 'center',
    marginBottom: 20,
  },
  glassTypeButton: {
    width: '45%',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    borderWidth: 2,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  glassTypeButtonSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: '#3b82f6',
    transform: [{ scale: 1.02 }],
  },
  glassTypeEmoji: {
    fontSize: 40,
    marginBottom: 8,
  },
  glassTypeName: {
    fontSize: 14,
    fontWeight: '600',
    opacity: 0.7,
    textAlign: 'center',
    marginBottom: 4,
  },
  glassTypeNameSelected: {
    opacity: 1,
    color: '#3b82f6',
    fontWeight: '700',
  },
  glassTypeSize: {
    fontSize: 12,
    opacity: 0.6,
    fontWeight: '500',
  },
});
