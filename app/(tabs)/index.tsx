import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, TouchableOpacity, ScrollView, Alert, Platform, Modal, TextInput } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

// Bildirim ayarları
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

interface UserProfile {
  gender: 'male' | 'female';
  age: number;
  weight: number;
  minimumWater: number;
  idealWater: number;
  dailyGoalMinimum: number;
  dailyGoalIdeal: number;
  glassSize: number;
  wakeUpHour: number;
  sleepHour: number;
  season: string;
  setupCompleted: boolean;
  notificationSound?: string;
}

interface WaterHistoryItem {
  id: string;
  amount: number;
  timestamp: number;
  time: string;
}

export default function HomeScreen() {
  const [waterCount, setWaterCount] = useState(0);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [showGlassPicker, setShowGlassPicker] = useState(false);
  const [tempGlassSize, setTempGlassSize] = useState(250);
  const [selectedAmount, setSelectedAmount] = useState(250);
  const [waterHistory, setWaterHistory] = useState<WaterHistoryItem[]>([]);
  const [showCustomAmountModal, setShowCustomAmountModal] = useState(false);
  const [customAmountInput, setCustomAmountInput] = useState('');
  const [showSoundPicker, setShowSoundPicker] = useState(false);
  const notificationListener = useRef<Notifications.Subscription | undefined>(undefined);
  const responseListener = useRef<Notifications.Subscription | undefined>(undefined);

  useEffect(() => {
    checkUserProfile();
  }, []);

  useEffect(() => {
    if (userProfile) {
      // İzinleri al ve bildirimleri kur
      registerForPushNotificationsAsync();
      loadWaterCount();
      loadWaterHistory();

      // Bildirim dinleyicileri
      notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
        console.log('Bildirim alındı:', notification);
      });

      responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
        console.log('Bildirim yanıtı:', response);
      });

      return () => {
        if (notificationListener.current) {
          notificationListener.current.remove();
        }
        if (responseListener.current) {
          responseListener.current.remove();
        }
      };
    }
  }, [userProfile]);

  const checkUserProfile = async () => {
    try {
      const profileData = await AsyncStorage.getItem('userProfile');
      
      if (profileData) {
        const profile = JSON.parse(profileData);
        if (profile.setupCompleted) {
          setUserProfile(profile);
        } else {
          router.replace('/welcome');
        }
      } else {
        router.replace('/welcome');
      }
    } catch (error) {
      console.error('Profil kontrol hatası:', error);
    } finally {
      setLoading(false);
    }
  };

  const registerForPushNotificationsAsync = async () => {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    
    if (finalStatus !== 'granted') {
      Alert.alert('Uyarı', 'Bildirim izni verilmedi! Hatırlatmalar çalışmayacak.');
      return;
    }
    
    setNotificationsEnabled(true);
  };

  const loadWaterCount = async () => {
    try {
      const today = new Date().toDateString();
      const savedData = await AsyncStorage.getItem('waterData');
      
      if (savedData) {
        const data = JSON.parse(savedData);
        if (data.date === today) {
          setWaterCount(data.count);
        } else {
          // Yeni gün, sayacı sıfırla
          setWaterCount(0);
          await AsyncStorage.setItem('waterData', JSON.stringify({ date: today, count: 0 }));
        }
      }
    } catch (error) {
      console.error('Veri yükleme hatası:', error);
    }
  };

  const loadWaterHistory = async () => {
    try {
      const today = new Date().toDateString();
      const historyData = await AsyncStorage.getItem('waterHistory');
      
      if (historyData) {
        const history = JSON.parse(historyData);
        // Sadece bugünün kayıtlarını göster
        const todayHistory = history.filter((item: WaterHistoryItem) => {
          const itemDate = new Date(item.timestamp).toDateString();
          return itemDate === today;
        });
        setWaterHistory(todayHistory.reverse()); // En yeniler üstte
      }
    } catch (error) {
      console.error('Geçmiş yükleme hatası:', error);
    }
  };

  const saveWaterHistory = async (newItem: WaterHistoryItem) => {
    try {
      const historyData = await AsyncStorage.getItem('waterHistory');
      let history: WaterHistoryItem[] = [];
      
      if (historyData) {
        history = JSON.parse(historyData);
      }
      
      history.push(newItem);
      
      // Son 100 kaydı tut (performans için)
      if (history.length > 100) {
        history = history.slice(-100);
      }
      
      await AsyncStorage.setItem('waterHistory', JSON.stringify(history));
      await loadWaterHistory(); // Listeyi güncelle
    } catch (error) {
      console.error('Geçmiş kaydetme hatası:', error);
    }
  };

  const saveWaterCount = async (count: number) => {
    try {
      const today = new Date().toDateString();
      await AsyncStorage.setItem('waterData', JSON.stringify({ date: today, count }));
    } catch (error) {
      console.error('Veri kaydetme hatası:', error);
    }
  };

  const addWater = () => {
    if (!userProfile) return;
    const amount = selectedAmount;
    const previousMl = waterCount * userProfile.glassSize;
    const newMl = previousMl + amount;
    const newCount = Math.round(newMl / userProfile.glassSize * 100) / 100;
    
    // Geçmişe kaydet
    const now = new Date();
    const historyItem: WaterHistoryItem = {
      id: Date.now().toString(),
      amount: amount,
      timestamp: now.getTime(),
      time: now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    };
    saveWaterHistory(historyItem);
    
    setWaterCount(newCount);
    saveWaterCount(newCount);

    if (newMl >= userProfile.idealWater && previousMl < userProfile.idealWater) {
      Alert.alert('Mükemmel! 🌟', `İdeal su hedefine ulaştınız! ${newMl} ml içtiniz.`);
    } else if (newMl >= userProfile.minimumWater && previousMl < userProfile.minimumWater) {
      Alert.alert('Harika! 💚', 'Minimum günlük su hedefine ulaştınız! İdeal hedefinize devam edin.');
    }
  };

  const changeGlassSize = async (newSize: number) => {
    if (!userProfile) return;
    
    const totalMl = waterCount * userProfile.glassSize;
    const newCount = totalMl / newSize;
    
    const updatedProfile = {
      ...userProfile,
      glassSize: newSize,
      dailyGoalMinimum: Math.ceil(userProfile.minimumWater / newSize),
      dailyGoalIdeal: Math.ceil(userProfile.idealWater / newSize),
    };
    
    setUserProfile(updatedProfile);
    setWaterCount(newCount);
    
    await AsyncStorage.setItem('userProfile', JSON.stringify(updatedProfile));
    await saveWaterCount(newCount);
    
    setShowGlassPicker(false);
  };

  const handleCustomAmount = () => {
    const amount = parseInt(customAmountInput);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Hata', 'Lütfen geçerli bir miktar girin (örn: 300)');
      return;
    }
    if (amount > 2000) {
      Alert.alert('Uyarı', '2000ml üzerinde miktar girmek mantıklı değil. Lütfen daha küçük bir değer girin.');
      return;
    }
    setSelectedAmount(amount);
    setShowCustomAmountModal(false);
    setCustomAmountInput('');
  };

  const changeNotificationSound = async (sound: string) => {
    if (!userProfile) return;
    
    const updatedProfile = {
      ...userProfile,
      notificationSound: sound,
    };
    
    setUserProfile(updatedProfile);
    await AsyncStorage.setItem('userProfile', JSON.stringify(updatedProfile));
    setShowSoundPicker(false);
  };

  const getSoundName = (sound: string) => {
    switch (sound) {
      case 'default': return 'Varsayılan';
      case 'cat': return 'Kedi 🐱';
      case 'bell': return 'Zil 🔔';
      case 'chime': return 'Çıngırak 🎵';
      case 'ding': return 'Ding 🔊';
      default: return 'Varsayılan';
    }
  };

  const removeWater = async () => {
    if (!userProfile) return;
    
    // Geçmişte kayıt varsa son kaydı sil
    if (waterHistory.length > 0) {
      try {
        const historyData = await AsyncStorage.getItem('waterHistory');
        if (historyData) {
          let history = JSON.parse(historyData);
          const today = new Date().toDateString();
          
          // Bugünün kayıtlarını bul
          const todayRecords = history.filter((item: WaterHistoryItem) => {
            const itemDate = new Date(item.timestamp).toDateString();
            return itemDate === today;
          });
          
          if (todayRecords.length > 0) {
            // Son kaydı bul ve sil
            const lastRecord = todayRecords[todayRecords.length - 1];
            history = history.filter((item: WaterHistoryItem) => item.id !== lastRecord.id);
            
            await AsyncStorage.setItem('waterHistory', JSON.stringify(history));
            await loadWaterHistory(); // Listeyi güncelle
            
            // Su miktarını son kayıt kadar azalt
            const totalMl = waterCount * userProfile.glassSize;
            const newMl = Math.max(0, totalMl - lastRecord.amount);
            const newCount = Math.round(newMl / userProfile.glassSize * 100) / 100;
            
            setWaterCount(newCount);
            saveWaterCount(newCount);
            return;
          }
        }
      } catch (error) {
        console.error('Son kayıt silme hatası:', error);
      }
    }
    
    // Geçmiş yoksa eski mantığı kullan
    const totalMl = waterCount * userProfile.glassSize;
    
    // Eğer toplam ml bardak boyutundan küçükse, sadece mevcut miktarı sıfırla
    if (totalMl < userProfile.glassSize) {
      if (totalMl > 0) {
        setWaterCount(0);
        saveWaterCount(0);
      }
      return;
    }
    
    // Normal çıkarma işlemi
    if (waterCount > 0) {
      const newCount = waterCount - 1;
      setWaterCount(newCount);
      saveWaterCount(newCount);
    }
  };

  const resetCount = () => {
    Alert.alert(
      'Sıfırla',
      'Su sayacını ve bugünün geçmişini sıfırlamak istediğinizden emin misiniz?',
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Sıfırla',
          style: 'destructive',
          onPress: async () => {
            setWaterCount(0);
            saveWaterCount(0);
            
            // Bugünün geçmişini temizle
            try {
              const historyData = await AsyncStorage.getItem('waterHistory');
              if (historyData) {
                const history = JSON.parse(historyData);
                const today = new Date().toDateString();
                // Bugünün kayıtlarını filtrele (sil)
                const filteredHistory = history.filter((item: WaterHistoryItem) => {
                  const itemDate = new Date(item.timestamp).toDateString();
                  return itemDate !== today;
                });
                await AsyncStorage.setItem('waterHistory', JSON.stringify(filteredHistory));
                setWaterHistory([]);
              }
            } catch (error) {
              console.error('Geçmiş temizleme hatası:', error);
            }
          },
        },
      ]
    );
  };

  const resetProfile = () => {
    Alert.alert(
      'Profili Sıfırla',
      'Profilinizi sıfırlayıp yeniden oluşturmak istiyor musunuz?',
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Sıfırla',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem('userProfile');
            router.replace('/welcome');
          },
        },
      ]
    );
  };

  const scheduleNotifications = async () => {
    if (!userProfile) return;

    // Mevcut bildirimleri iptal et
    await Notifications.cancelAllScheduledNotificationsAsync();

    const wakeUp = userProfile.wakeUpHour;
    const sleep = userProfile.sleepHour;
    
    // Uyanma ve uyuma saatlerine göre 2 saatte bir hatırlatma oluştur
    const hours: number[] = [];
    let currentHour = wakeUp;
    
    // Eğer uyuma saati uyanma saatinden küçükse (örn: 23:00 uyanma, 07:00 uyuma)
    if (sleep < wakeUp) {
      // Gün içi saatler
      while (currentHour < 24) {
        hours.push(currentHour);
        currentHour += 2;
      }
      // Gece saatleri
      currentHour = 0;
      while (currentHour <= sleep) {
        hours.push(currentHour);
        currentHour += 2;
      }
    } else {
      // Normal durum (örn: 07:00 uyanma, 23:00 uyuma)
      while (currentHour <= sleep) {
        hours.push(currentHour);
        currentHour += 2;
      }
    }
    
    const selectedSound = userProfile.notificationSound || 'default';
    
    for (const hour of hours) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '💧 Su İçme Zamanı!',
          body: 'Bir bardak su içmeyi unutma! Sağlıklı kalmak için düzenli su tüketimi önemli.',
          sound: selectedSound === 'default' ? true : `${selectedSound}.wav`,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
          hour,
          minute: 0,
          repeats: true,
        },
      });
    }

    const seasonText = userProfile.season === 'summer' ? 'Yaz' : 
                       userProfile.season === 'spring' ? 'İlkbahar' :
                       userProfile.season === 'autumn' ? 'Sonbahar' : 'Kış';

    Alert.alert(
      'Başarılı! ✅', 
      `Hatırlatmalar ${wakeUp}:00 - ${sleep}:00 arası ayarlandı.\n\n${hours.length} adet bildirim (${hours.map(h => h + ':00').join(', ')})\n\nMevsim: ${seasonText}`
    );
  };

  if (loading) {
    return (
      <ThemedView style={styles.loadingContainer}>
        <ThemedText>Yükleniyor...</ThemedText>
      </ThemedView>
    );
  }

  if (!userProfile) {
    return null;
  }

  const percentage = (waterCount / userProfile.dailyGoalIdeal) * 100;
  const totalMl = waterCount * userProfile.glassSize;
  const minimumPercentage = (waterCount / userProfile.dailyGoalMinimum) * 100;

  const getSeasonEmoji = () => {
    switch (userProfile.season) {
      case 'summer': return '☀️';
      case 'spring': return '🌸';
      case 'autumn': return '🍂';
      case 'winter': return '❄️';
      default: return '🌍';
    }
  };

  const getSeasonName = () => {
    switch (userProfile.season) {
      case 'summer': return 'Yaz';
      case 'spring': return 'İlkbahar';
      case 'autumn': return 'Sonbahar';
      case 'winter': return 'Kış';
      default: return '';
    }
  };

  return (
    <>
    <ScrollView style={styles.container}>
      <ThemedView style={styles.content}>
        {/* Başlık */}
        <ThemedView style={styles.header}>
          <ThemedText type="title" style={styles.title}>💧 Su İçme Hatırlatıcı</ThemedText>
          <ThemedView style={styles.statsContainer}>
            <ThemedView style={styles.statBox}>
              <ThemedText style={styles.statLabel}>Minimum</ThemedText>
              <ThemedText style={styles.statValue}>{userProfile.minimumWater} ml</ThemedText>
              <ThemedText style={styles.statSubValue}>{userProfile.dailyGoalMinimum} × {userProfile.glassSize}ml</ThemedText>
            </ThemedView>
            <ThemedView style={[styles.statBox, styles.statBoxIdeal]}>
              <ThemedText style={[styles.statLabel, styles.statLabelIdeal]}>İdeal 🎯</ThemedText>
              <ThemedText style={[styles.statValue, styles.statValueIdeal]}>{userProfile.idealWater} ml</ThemedText>
              <ThemedText style={styles.statSubValue}>{userProfile.dailyGoalIdeal} × {userProfile.glassSize}ml</ThemedText>
            </ThemedView>
          </ThemedView>
          <ThemedText style={styles.profileInfo}>
            {userProfile.gender === 'male' ? '👨' : '👩'} {userProfile.age} yaş • {userProfile.weight} kg • {getSeasonEmoji()} {getSeasonName()}
          </ThemedText>
        </ThemedView>

        {/* Su bardağı görseli ve sayaç */}
        <ThemedView style={styles.glassContainer}>
          <TouchableOpacity onPress={() => addWater()} activeOpacity={0.8}>
            <ThemedView style={styles.glassWrapper}>
              <ThemedView style={styles.glass}>
                {/* Yansıma efekti - sol */}
                <ThemedView style={styles.glassReflection} />
                
                {/* Su dalgaları efekti */}
                <ThemedView style={[styles.waterLevel, { height: `${Math.min(percentage, 100)}%` }]}>
                  <ThemedView style={styles.waterWave} />
                  <ThemedView style={styles.waterShine} />
                </ThemedView>
                
                {/* Minimum seviye göstergesi */}
                {minimumPercentage >= 100 && (
                  <ThemedView style={[styles.minimumLine, { bottom: `${(userProfile.minimumWater / userProfile.idealWater) * 100}%` }]} />
                )}
                
                {/* Sayaç metni */}
                <ThemedView style={styles.glassTextContainer}>
                  <ThemedText style={styles.glassText}>{waterCount}</ThemedText>
                  <ThemedText style={styles.glassTextDivider}>/</ThemedText>
                  <ThemedText style={styles.glassTextGoal}>{userProfile.dailyGoalIdeal}</ThemedText>
                </ThemedView>
                
                {/* Emoji göstergesi */}
                <ThemedText style={styles.glassEmoji}>
                  {percentage >= 100 ? '🎉' : percentage >= 75 ? '😊' : percentage >= 50 ? '💪' : percentage >= 25 ? '💧' : '🥤'}
                </ThemedText>
              </ThemedView>
            </ThemedView>
          </TouchableOpacity>
          <ThemedText style={styles.mlText}>
            💧 {totalMl} ml • Bardağa dokun
          </ThemedText>
          <ThemedView style={styles.progressLabels}>
            <ThemedText style={styles.progressLabelMin}>
              Min: {Math.min(minimumPercentage, 100).toFixed(0)}% 
            </ThemedText>
            <ThemedText style={styles.progressLabelIdeal}>
              İdeal: {Math.min(percentage, 100).toFixed(0)}%
            </ThemedText>
          </ThemedView>
        </ThemedView>

        {/* İlerleme çubuğu */}
        <ThemedView style={styles.progressContainer}>
          <ThemedView style={styles.progressBar}>
            <ThemedView style={[styles.progressFill, { width: `${Math.min(percentage, 100)}%` }]} />
          </ThemedView>
          <ThemedText style={styles.percentageText}>%{percentage.toFixed(0)}</ThemedText>
        </ThemedView>

        {/* Miktar Seçimi */}
        <ThemedView style={styles.quickAddContainer}>
          <ThemedText style={styles.quickAddTitle}>
            Miktar Seç • Bardağa Dokun ve {selectedAmount}ml Ekle 💧
          </ThemedText>
          <ThemedView style={styles.quickAddButtons}>
            <TouchableOpacity 
              style={[
                styles.quickAddButton, 
                styles.quickAddSmall,
                selectedAmount === 150 && styles.quickAddSelected
              ]} 
              onPress={() => setSelectedAmount(150)}
            >
              <ThemedText style={styles.quickAddEmoji}>🥤</ThemedText>
              <ThemedText style={styles.quickAddText}>150ml</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[
                styles.quickAddButton, 
                styles.quickAddMedium,
                selectedAmount === 250 && styles.quickAddSelected
              ]} 
              onPress={() => setSelectedAmount(250)}
            >
              <ThemedText style={styles.quickAddEmoji}>🥛</ThemedText>
              <ThemedText style={styles.quickAddText}>250ml</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[
                styles.quickAddButton, 
                styles.quickAddLarge,
                selectedAmount === 350 && styles.quickAddSelected
              ]} 
              onPress={() => setSelectedAmount(350)}
            >
              <ThemedText style={styles.quickAddEmoji}>🍺</ThemedText>
              <ThemedText style={styles.quickAddText}>350ml</ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[
                styles.quickAddButton, 
                styles.quickAddBottle,
                selectedAmount === 500 && styles.quickAddSelected
              ]} 
              onPress={() => setSelectedAmount(500)}
            >
              <ThemedText style={styles.quickAddEmoji}>🧴</ThemedText>
              <ThemedText style={styles.quickAddText}>500ml</ThemedText>
            </TouchableOpacity>
          </ThemedView>
          
          {/* Özel Miktar Butonu */}
          <TouchableOpacity 
            style={styles.customAmountButton}
            onPress={() => setShowCustomAmountModal(true)}
          >
            <ThemedText style={styles.customAmountButtonText}>✏️ Özel Miktar</ThemedText>
          </TouchableOpacity>
        </ThemedView>

        {/* Ana Butonlar */}
        <ThemedView style={styles.buttonContainer}>
          <TouchableOpacity 
            style={[styles.button, styles.removeButton]} 
            onPress={removeWater}
          >
            <ThemedText style={styles.buttonText}>- Çıkar</ThemedText>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.button, styles.resetButton]} 
            onPress={resetCount}
          >
            <ThemedText style={styles.buttonText}>🔄 Sıfırla</ThemedText>
          </TouchableOpacity>
        </ThemedView>

        {/* Geçmiş Kayıtlar */}
        {waterHistory.length > 0 && (
          <ThemedView style={styles.historyContainer}>
            <ThemedText style={styles.historyTitle}>📋 Bugünün Geçmişi ({waterHistory.length} kayıt)</ThemedText>
            <ThemedView style={styles.historyList}>
              {waterHistory.slice(0, 5).map((item) => (
                <ThemedView key={item.id} style={styles.historyItem}>
                  <ThemedView style={styles.historyItemLeft}>
                    <ThemedText style={styles.historyTime}>{item.time}</ThemedText>
                    <ThemedText style={styles.historyAmount}>💧 {item.amount} ml</ThemedText>
                  </ThemedView>
                  <ThemedText style={styles.historyIcon}>
                    {item.amount >= 500 ? '🧴' : item.amount >= 350 ? '🍺' : item.amount >= 250 ? '🥛' : '🥤'}
                  </ThemedText>
                </ThemedView>
              ))}
            </ThemedView>
            {waterHistory.length > 5 && (
              <ThemedText style={styles.historyMore}>
                +{waterHistory.length - 5} kayıt daha...
              </ThemedText>
            )}
          </ThemedView>
        )}

        <ThemedView style={styles.buttonContainer}>
          <TouchableOpacity 
            style={[styles.button, styles.notificationButton]} 
            onPress={scheduleNotifications}
          >
            <ThemedText style={styles.buttonText}>🔔 Hatırlatma</ThemedText>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.button, styles.soundButton]} 
            onPress={() => setShowSoundPicker(true)}
          >
            <ThemedText style={styles.buttonText}>
              🔊 Ses: {getSoundName(userProfile.notificationSound || 'default')}
            </ThemedText>
          </TouchableOpacity>
        </ThemedView>

        <TouchableOpacity style={[styles.button, styles.profileButton]} onPress={resetProfile}>
          <ThemedText style={styles.buttonText}>👤 Profili Yeniden Oluştur</ThemedText>
        </TouchableOpacity>

        {/* Bilgi */}
        <ThemedView style={styles.infoContainer}>
          <ThemedText style={styles.infoTitle}>💡 Su İhtiyacınız Hakkında:</ThemedText>
          <ThemedText style={styles.infoText}>
            🔵 <ThemedText style={styles.infoBold}>Minimum:</ThemedText> {userProfile.minimumWater} ml - Vücut fonksiyonları için gereken temel miktar
          </ThemedText>
          <ThemedText style={styles.infoText}>
            💚 <ThemedText style={styles.infoBold}>İdeal:</ThemedText> {userProfile.idealWater} ml - Optimum sağlık için önerilen miktar
          </ThemedText>
          <ThemedText style={styles.infoText}>
            🥤 Her kap {userProfile.glassSize} ml ({userProfile.glassSize < 200 ? 'Küçük' : userProfile.glassSize < 300 ? 'Orta' : userProfile.glassSize < 450 ? 'Büyük' : 'Şişe'} boyut)
          </ThemedText>
          <ThemedText style={styles.infoText}>
            {getSeasonEmoji()} {getSeasonName()} mevsimi için su ihtiyacınız özel olarak hesaplandı
          </ThemedText>
          <ThemedText style={styles.infoText}>
            ⏰ Hatırlatmalar {userProfile.wakeUpHour}:00 - {userProfile.sleepHour}:00 arası aktif
          </ThemedText>
          <ThemedText style={styles.infoText}>
            💪 Düzenli su tüketimi enerji, cilt sağlığı ve sindirim için önemlidir
          </ThemedText>
          <ThemedText style={styles.infoText}>
            • Her gün yeni sayaç otomatik başlar
          </ThemedText>
        </ThemedView>
      </ThemedView>
    </ScrollView>

      {/* Özel Miktar Modal */}
    <Modal
      visible={showCustomAmountModal}
      transparent={true}
      animationType="fade"
      onRequestClose={() => setShowCustomAmountModal(false)}
    >
      <TouchableOpacity 
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => setShowCustomAmountModal(false)}
      >
        <TouchableOpacity 
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
        >
          <ThemedView style={styles.modalContent}>
            <ThemedText style={styles.modalTitle}>✏️ Özel Miktar Gir</ThemedText>
            <ThemedText style={styles.modalSubtitle}>İçtiğiniz su miktarını ml cinsinden yazın</ThemedText>
            
            <TextInput
              style={styles.modalInput}
              placeholder="Örn: 300"
              placeholderTextColor="#9ca3af"
              keyboardType="number-pad"
              value={customAmountInput}
              onChangeText={setCustomAmountInput}
              maxLength={4}
              autoFocus
            />

            <ThemedView style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setShowCustomAmountModal(false);
                  setCustomAmountInput('');
                }}
              >
                <ThemedText style={styles.modalButtonText}>İptal</ThemedText>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={handleCustomAmount}
              >
                <ThemedText style={[styles.modalButtonText, styles.modalButtonTextConfirm]}>Seç</ThemedText>
              </TouchableOpacity>
            </ThemedView>
          </ThemedView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>

    {/* Ses Seçici Modal */}
    <Modal
      visible={showSoundPicker}
      transparent={true}
      animationType="fade"
      onRequestClose={() => setShowSoundPicker(false)}
    >
      <TouchableOpacity 
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => setShowSoundPicker(false)}
      >
        <TouchableOpacity 
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
        >
          <ThemedView style={styles.modalContent}>
            <ThemedText style={styles.modalTitle}>🔊 Bildirim Sesi Seç</ThemedText>
            <ThemedText style={styles.modalSubtitle}>Hatırlatmalar için ses seçin</ThemedText>
            
            <ThemedView style={styles.soundOptions}>
              {[
                { id: 'default', name: 'Varsayılan', emoji: '🔔' },
                { id: 'cat', name: 'Kedi', emoji: '🐱' },
                { id: 'bell', name: 'Zil', emoji: '🔔' },
                { id: 'chime', name: 'Çıngırak', emoji: '🎵' },
                { id: 'ding', name: 'Ding', emoji: '🔊' },
              ].map((sound) => (
                <TouchableOpacity
                  key={sound.id}
                  style={[
                    styles.soundOption,
                    (userProfile.notificationSound || 'default') === sound.id && styles.soundOptionSelected,
                  ]}
                  onPress={() => changeNotificationSound(sound.id)}
                >
                  <ThemedText style={styles.soundOptionEmoji}>{sound.emoji}</ThemedText>
                  <ThemedText style={styles.soundOptionText}>{sound.name}</ThemedText>
                  {(userProfile.notificationSound || 'default') === sound.id && (
                    <ThemedText style={styles.soundOptionCheck}>✓</ThemedText>
                  )}
                </TouchableOpacity>
              ))}
            </ThemedView>

            <TouchableOpacity 
              style={[styles.modalButton, styles.modalButtonConfirm]}
              onPress={() => setShowSoundPicker(false)}
            >
              <ThemedText style={[styles.modalButtonText, styles.modalButtonTextConfirm]}>Kapat</ThemedText>
            </TouchableOpacity>
          </ThemedView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 20,
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    padding: 20,
    borderRadius: 20,
  },
  title: {
    fontSize: 28,
    marginBottom: 15,
    textAlign: 'center',
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 16,
    opacity: 0.7,
    textAlign: 'center',
    marginBottom: 5,
  },
  profileInfo: {
    fontSize: 14,
    opacity: 0.6,
    textAlign: 'center',
  },
  glassContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  glassWrapper: {
    position: 'relative',
  },
  glass: {
    width: 180,
    height: 240,
    borderWidth: 6,
    borderColor: '#3b82f6',
    borderRadius: 30,
    borderBottomLeftRadius: 35,
    borderBottomRightRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'rgba(59, 130, 246, 0.03)',
    elevation: 8,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  glassReflection: {
    position: 'absolute',
    left: 10,
    top: 15,
    width: 30,
    height: 80,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 15,
    transform: [{ rotate: '-10deg' }],
    zIndex: 10,
  },
  waterLevel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#3b82f6',
    opacity: 0.85,
  },
  waterWave: {
    position: 'absolute',
    top: -5,
    left: 0,
    right: 0,
    height: 10,
    backgroundColor: 'rgba(59, 130, 246, 0.3)',
    borderTopLeftRadius: 50,
    borderTopRightRadius: 50,
  },
  waterShine: {
    position: 'absolute',
    top: 10,
    left: 15,
    width: 40,
    height: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 20,
    transform: [{ rotate: '-15deg' }],
  },
  glassTextContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    zIndex: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  glassText: {
    fontSize: 36,
    fontWeight: '900',
    color: '#3b82f6',
  },
  glassTextDivider: {
    fontSize: 28,
    fontWeight: '600',
    color: '#9ca3af',
    marginHorizontal: 4,
  },
  glassTextGoal: {
    fontSize: 24,
    fontWeight: '700',
    color: '#6b7280',
  },
  glassEmoji: {
    position: 'absolute',
    bottom: 15,
    fontSize: 32,
    zIndex: 5,
  },
  mlText: {
    fontSize: 20,
    marginTop: 15,
    fontWeight: '600',
  },
  progressContainer: {
    marginBottom: 30,
  },
  progressBar: {
    height: 30,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderRadius: 15,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3b82f6',
    borderRadius: 15,
  },
  percentageText: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '600',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 15,
  },
  button: {
    padding: 18,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  addButton: {
    backgroundColor: '#10b981',
    flex: 1,
  },
  removeButton: {
    backgroundColor: '#ef4444',
    flex: 1,
  },
  resetButton: {
    backgroundColor: '#f59e0b',
    flex: 1,
  },
  notificationButton: {
    backgroundColor: '#8b5cf6',
    flex: 1,
  },
  soundButton: {
    backgroundColor: '#ec4899',
    flex: 1,
  },
  profileButton: {
    backgroundColor: '#6b7280',
    marginBottom: 30,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  infoContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 20,
    borderRadius: 12,
    marginBottom: 30,
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 15,
  },
  infoText: {
    fontSize: 14,
    marginBottom: 8,
    opacity: 0.8,
    lineHeight: 20,
  },
  infoBold: {
    fontWeight: '700',
    opacity: 1,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 15,
    marginBottom: 10,
    width: '100%',
    paddingHorizontal: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 15,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  statBoxIdeal: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  statLabel: {
    fontSize: 12,
    opacity: 0.7,
    marginBottom: 5,
    fontWeight: '600',
  },
  statLabelIdeal: {
    color: '#10b981',
    opacity: 1,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 3,
    color: '#3b82f6',
  },
  statValueIdeal: {
    color: '#10b981',
    fontSize: 22,
  },
  statSubValue: {
    fontSize: 11,
    opacity: 0.6,
  },
  minimumLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#10b981',
    opacity: 0.5,
    zIndex: 2,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingHorizontal: 10,
  },
  progressLabelMin: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3b82f6',
  },
  progressLabelIdeal: {
    fontSize: 13,
    fontWeight: '600',
    color: '#10b981',
  },
  quickAddContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    padding: 15,
    borderRadius: 16,
    marginBottom: 20,
  },
  quickAddTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
    opacity: 0.8,
  },
  quickAddButtons: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  quickAddButton: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  quickAddSmall: {
    borderColor: '#93c5fd',
  },
  quickAddMedium: {
    borderColor: '#60a5fa',
  },
  quickAddLarge: {
    borderColor: '#3b82f6',
  },
  quickAddBottle: {
    borderColor: '#2563eb',
  },
  quickAddSelected: {
    backgroundColor: '#3b82f6',
    borderColor: '#2563eb',
    transform: [{ scale: 1.05 }],
    elevation: 5,
    shadowOpacity: 0.3,
  },
  quickAddEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  quickAddText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#3b82f6',
  },
  changeGlassButton: {
    backgroundColor: '#3b82f6',
    flex: 1,
  },
  glassPickerContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    padding: 15,
    borderRadius: 16,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#3b82f6',
  },
  glassPickerTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
    color: '#3b82f6',
  },
  glassPickerButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  glassPickerButton: {
    width: '31%',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  glassPickerButtonSelected: {
    backgroundColor: '#3b82f6',
    borderColor: '#2563eb',
  },
  glassPickerEmoji: {
    fontSize: 28,
    marginBottom: 4,
  },
  glassPickerLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  glassPickerSize: {
    fontSize: 10,
    opacity: 0.7,
  },
  historyContainer: {
    backgroundColor: 'rgba(59, 130, 246, 0.05)',
    padding: 15,
    borderRadius: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    color: '#3b82f6',
  },
  historyList: {
    gap: 8,
  },
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  historyItemLeft: {
    flex: 1,
  },
  historyTime: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
    opacity: 0.7,
  },
  historyAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#3b82f6',
  },
  historyIcon: {
    fontSize: 24,
  },
  historyMore: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
    opacity: 0.6,
    fontStyle: 'italic',
  },
  customAmountButton: {
    backgroundColor: '#8b5cf6',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
    borderWidth: 2,
    borderColor: '#7c3aed',
  },
  customAmountButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 25,
    width: 300,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
    color: '#1f2937',
  },
  modalSubtitle: {
    fontSize: 14,
    marginBottom: 20,
    textAlign: 'center',
    opacity: 0.7,
    color: '#4b5563',
  },
  modalInput: {
    borderWidth: 2,
    borderColor: '#3b82f6',
    borderRadius: 12,
    padding: 15,
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 20,
    fontWeight: '600',
    color: '#1f2937',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  modalButton: {
    flex: 1,
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#e5e7eb',
  },
  modalButtonConfirm: {
    backgroundColor: '#3b82f6',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#4b5563',
  },
  modalButtonTextConfirm: {
    color: '#fff',
  },
  soundOptions: {
    gap: 10,
    marginBottom: 20,
  },
  soundOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#e5e7eb',
  },
  soundOptionSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#3b82f6',
  },
  soundOptionEmoji: {
    fontSize: 28,
    marginRight: 12,
  },
  soundOptionText: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    color: '#1f2937',
  },
  soundOptionCheck: {
    fontSize: 24,
    color: '#3b82f6',
    fontWeight: '700',
  },
});
