# Limira Grow Water

[English](README.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md)

**Tek bir depodan üç saksı için otomatik sulama.**

![Limira Grow Water, adaçayı yeşili kasa, önden görünüm](media/sage_front.jpg)

Güneş alan tarafta toprak kurumaya başlamışken gölgede hâlâ nemlidir. Limira Grow Water her saksıyı ayrı ayrı kontrol eder. Sulamanın hangi nem seviyesinde başlayıp ne zaman duracağını siz belirlersiniz.

**Deneme serisini geliştiriyoruz.** Cihaz henüz satışta değil. Görsellerde kasanın bilgisayarda oluşturulmuş modelleri gösteriliyor.

## Sulama nasıl çalışır?

1. Her saksıda iki sensör toprak nemini ölçer. Biri yüzeye yakın, diğeri daha derindedir.
2. Sulama zamanı geldiğinde cihaz ortak depodan su verir. Aynı anda birkaç bitkinin suya ihtiyacı varsa sırayla sulanırlar.
3. Sensör saksı tabağında su algılarsa o saksının sulanması durur. Depoda çok az su kaldıysa sulama tüm saksılar için durur.

Deponun altındaki ağırlık sensörü kalan suyu ve her saksının tüketimini gösterir.

## Telefonunuzda neler görebilirsiniz?

Ev Wi-Fi ağında cihazın sayfasını tarayıcıda açın. Sensör değerleri ve olay günlüğü orada görünür. Sulama için internet bağlantısı veya abonelik gerekmez. Ayarlar kasanın üzerindeki döner düğme ve ekranla değiştirilebilir.

![Kapaktaki ekran ve döner kontrol düğmesi](media/sage_screen.jpg)

## Bağlantılar

Önde: 12 V güç, pompaların açma/kapama anahtarı, depo (TANK), sıcaklık sensörü (TEMP). Arkada: deponun altındaki terazi (SCALE) ve üç saksı (POT 1, POT 2, POT 3).

![Arka panel: SCALE, POT 1–3](media/sage_rear.jpg)

## Kasa renkleri

| | | |
|---|---|---|
| ![Grafit](media/graphite_front.jpg) | ![Okyanus](media/ocean_front.jpg) | ![Kum](media/sand_front.jpg) |
| Grafit | Okyanus | Kum |
| ![Terakota](media/terracotta_front.jpg) | ![İki renkli](media/twotone_front.jpg) | ![Adaçayı, üstten görünüm](media/sage_top.jpg) |
| Terakota | İki renkli | Adaçayı, üstten görünüm |

## Cihazı nasıl test ediyoruz?

İlk parti için sipariş vermeden önce cihazın davranışını simülatörde 34 farklı senaryoda test ediyoruz. Bunlar arasında deponun boş olması, saksı tabağının ıslak olması, sensör arızası ve teraziyle bağlantının kesilmesi de var. Senaryolardan birinde ikinci saksının tabağı sulama başlamadan önce ıslaktı ve yalnızca birinci ve üçüncü saksılar su aldı.

Aynı üretim öncesi testi, cihaz geliştirdiğimiz müşterilere de sunuyoruz.

## Geliştirme

Cihazı Limira WebWave stüdyosu geliştiriyor: devre tasarımı, gömülü yazılım, kasa tasarımı ve üretime hazırlık. Stüdyo ve özel cihaz geliştirme hakkında: [limirawebwave.com](https://limirawebwave.com/#electronics).

Tüm hakları saklıdır. Limira adı ve logosu projeyi geliştiren kişiye aittir. Kaynak kod, şemalar ve kasa dosyaları bu kod deposunda yayımlanmıyor.
