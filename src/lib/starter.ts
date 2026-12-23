// Tayyor boshlang'ich lug'atlar — yangi foydalanuvchi bir bosishda qo'shadi
const p = (s: string) => s.trim().split('\n').map((l) => { const [term, meaning] = l.split(' - '); return { term: term.trim(), meaning: meaning.trim() } })

export const STARTER = [
  { id: 'en', name: 'Ingliz tili: kundalik 40 so\'z', src: 'en', words: p(`
house - uy
water - suv
bread - non
book - kitob
friend - do'st
family - oila
work - ish
school - maktab
city - shahar
street - ko'cha
car - mashina
money - pul
time - vaqt
day - kun
night - tun
morning - ertalab
food - ovqat
apple - olma
dog - it
cat - mushuk
sun - quyosh
moon - oy
rain - yomg'ir
tree - daraxt
flower - gul
door - eshik
window - deraza
table - stol
chair - stul
phone - telefon
big - katta
small - kichik
good - yaxshi
bad - yomon
new - yangi
old - eski
fast - tez
slow - sekin
happy - xursand
beautiful - chiroyli`) },
  { id: 'de', name: 'Nemis tili: boshlang\'ich 30 so\'z', src: 'de', words: p(`
Haus - uy
Wasser - suv
Brot - non
Buch - kitob
Freund - do'st
Familie - oila
Arbeit - ish
Schule - maktab
Stadt - shahar
Straße - ko'cha
Auto - mashina
Geld - pul
Zeit - vaqt
Tag - kun
Nacht - tun
Morgen - ertalab
Essen - ovqat
Apfel - olma
Hund - it
Katze - mushuk
Sonne - quyosh
Mond - oy
Regen - yomg'ir
Baum - daraxt
Blume - gul
Tür - eshik
Fenster - deraza
Tisch - stol
groß - katta
klein - kichik`) },
  { id: 'ru', name: 'Rus tili: boshlang\'ich 30 so\'z', src: 'ru', words: p(`
дом - uy
вода - suv
хлеб - non
книга - kitob
друг - do'st
семья - oila
работа - ish
школа - maktab
город - shahar
улица - ko'cha
машина - mashina
деньги - pul
время - vaqt
день - kun
ночь - tun
утро - ertalab
еда - ovqat
яблоко - olma
собака - it
кошка - mushuk
солнце - quyosh
луна - oy
дождь - yomg'ir
дерево - daraxt
цветок - gul
дверь - eshik
окно - deraza
стол - stol
большой - katta
маленький - kichik`) },
  { id: 'tr', name: 'Turk tili: boshlang\'ich 25 so\'z', src: 'tr', words: p(`
ev - uy
su - suv
ekmek - non
kitap - kitob
arkadaş - do'st
aile - oila
iş - ish
okul - maktab
şehir - shahar
sokak - ko'cha
araba - mashina
para - pul
zaman - vaqt
gün - kun
gece - tun
sabah - ertalab
yemek - ovqat
elma - olma
köpek - it
kedi - mushuk
güneş - quyosh
ay - oy
yağmur - yomg'ir
ağaç - daraxt
çiçek - gul`) },
]
