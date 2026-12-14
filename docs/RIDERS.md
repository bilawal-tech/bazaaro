# Riders

Delivery riders ka feature, kai chhote hisson mein ban raha hai. Is waqt tak: **rider account** (hissa 1) aur **delivery status aur rider ka API** (hissa 2), **admin Orders page par rider assign** (hissa 3), **rider ka page** (hissa 4), **customer ko delivery ka haal** (hissa 5).

## Rider account (hissa 1)
- `User.role` mein `rider` hai, saath mein `rider.city` aur `rider.isActive` (khali = active).
- Rider khud register nahi karta. Admin **Riders** page (`/admin/riders`) se naam, email, phone, shehar aur temporary password dekar banata hai.
- Admin rider ko badal sakta hai (naam, phone, shehar, naya password) ya **Disable** kar sakta hai. Disable hone par purana token bhi kaam nahi karta aur login nahi hota.
- Rider login ke baad seedha `/rider` par jata hai. Admin pages rider ke liye band hain (403).
- Abhi `/rider` par sirf khali page hai. Orders aur status buttons agle hisson mein.

## API (sirf admin)
| Route | Kaam |
|---|---|
| `GET /api/riders?page=1&limit=10` | Riders ki list |
| `POST /api/riders` | Naya rider: `name, email, phone, city, password` |
| `PUT /api/riders/:id` | `name, phone, city, isActive, password` mein se jo bhejo (email nahi badalta) |

## Delivery status (hissa 2)
Order mein `delivery` hissa hai: `rider`, `status` aur har qadam ka waqt. Purane orders mein ye nahi hota, khali ka matlab `unassigned`. Customer ko dikhne wala `orderStatus` saath sync rehta hai.

| delivery.status | Kaun badalta hai | orderStatus |
|---|---|---|
| unassigned | shuru mein | processing |
| assigned | rider accept kare ya admin assign kare | processing |
| picked_up | rider (pehle accept zaroori) | shipped |
| out_for_delivery | rider | shipped |
| delivered | rider | delivered (COD ka payment Completed) |
| failed | rider (wajah zaroori) | shipped, admin dobara assign karta hai |

- **Available:** rider ko apne shehar ke wo orders dikhte hain jo `processing` hon, kisi ko diye na hon, aur COD ho ya card ka paisa mil chuka ho. Phone, naam aur street nahi dikhte, jab tak rider accept na kare.
- **Accept** atomic hai: do rider ek order nahi le sakte, doosre ko 409 milta hai.
- Admin ne order diya ho to rider ko bhi accept karna parta hai, warna pickup nahi hota. Rider pickup se pehle order wapas (`release`) bhi kar sakta hai.
- Har qadam "guarded" hai: sirf apne order par, aur sirf sahi status se agla qadam. Galat ho to 403 ya 409 aur wajah.
- Wada: `DELIVERY_PROMISE_MINUTES` (default 45). `actual_minutes` pickup se delivered tak.

## API
Rider ke routes (sirf `rider` role), base `/api/rider/orders`:

| Route | Kaam |
|---|---|
| `GET /?tab=available\|mine\|done` | Apni list (`page`, `limit`) |
| `PUT /:id/accept` | Available se uthao ya admin ka diya hua maan lo |
| `PUT /:id/release` | Pickup se pehle wapas |
| `PUT /:id/pickup`, `/out`, `/deliver` | Agla qadam |
| `PUT /:id/fail` | Body `{ "reason": "..." }` (3 se 200 harf) |

Admin: `PUT /api/orders/:id/assign` (`{ "riderId": "..." }`) aur `PUT /api/orders/:id/unassign`. Pickup ke baad rider badla nahi ja sakta. Admin ki orders list mein `delivery.rider` ka naam aur phone aata hai.

## Events
Har badlav par `delivery.status_changed` (topic `bazaaro.delivery`), aur jab `orderStatus` badle to `order.status_changed` (`changed_by: rider`). Details `docs/EVENTS.md` mein. `distance_km` aur `is_raining` asli store ke paas nahi, to null jate hain (Silver ko keys chahiye, value null ho sakti hai).

## Admin Orders page (hissa 3)
Orders table mein naya **Delivery** khana: delivery status, rider ka naam, aur dropdown se rider assign / badalna / hatana.
- Dropdown mein order ke shehar ke riders pehle aate hain, band (disabled) riders nahi aate.
- Dropdown sirf tab chalta hai jab order `processing` ya `shipped` ho, delivery `unassigned`, `assigned` ya `failed` ho, aur payment COD ho ya card ka paisa mil chuka ho. Pickup ke baad rider nahi badlta.
- Rider ne abhi accept nahi kiya to "Waiting for rider to accept" likha aata hai. Failed delivery par rider ki likhi wajah dikhti hai.
- Status badalne par bhi customer aur rider ka naam list mein rehta hai.
- Payment column pehle hamesha COD dikhata tha; ab asli payment method dikhta hai.

## Rider ka page (hissa 4)
`/rider` par teen tab:
- **My deliveries:** chal rahi deliveries. Poora address, customer ka phone (dabane par call), "Open in Maps" link, items, note, aur wahi ek agla button: Accept → Picked up → Out for delivery → Delivered. Pickup se pehle "Give back", aur pickup ke baad "Delivery failed" (wajah likhni parti hai).
- **Available:** apne shehar ke naye orders (phone aur street chhupe hote hain). "Accept order" dabate hi order "My deliveries" mein chala jata hai. Agar kisi aur ne pehle le liya to message aata hai aur list taaza ho jati hai.
- **Done:** delivered aur failed orders.
- COD order par "Collect Rs. ..." dikhta hai. Delivered dabane se pehle popup poochta hai ke paisa mil gaya.
- List har 30 second mein khud taaza hoti hai (page nazar aa raha ho aur koi popup khula na ho), aur Refresh button bhi hai.

## Customer ko kya dikhta hai (hissa 5)
Order page par "Delivery" dabba aur order list mein "On the way" badge. Server customer ko delivery ka sirf utna hissa deta hai jo uske kaam ka hai:
- Rider ka **naam** tab dikhta hai jab rider ne order accept kar liya ho (sirf admin ka assign kaafi nahi).
- Rider ka **phone** sirf pickup se delivery tak (call button ke saath). Delivered hone ke baad sirf naam.
- Failed delivery par sirf "We could not deliver, we will contact you". Rider ki likhi wajah, rider ki id, koshishon ki ginti aur wada customer ko nahi jate.
- Cancelled order par delivery nahi dikhti.
- Admin ko poori maloomat milti hai (single order API par).
- Cancel ke jawab mein bhi ab customer ka naam aata hai aur delivery ka customer wala hissa.

## Test
```powershell
cd server
npm test
```

## Aage
Admin orders page par rider assign karna, rider ka page, customer ko rider ki maloomat. Design ke mutabiq ek ek patch.
