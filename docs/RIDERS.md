# Riders

Delivery riders ka feature, kai chhote hisson mein ban raha hai. Is waqt tak: **rider account** (hissa 1).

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

## Test
```powershell
cd server
npm test
```

## Aage
Delivery status aur rider ke orders, admin ka assign, rider page, customer ko rider ki maloomat. Design ke mutabiq ek ek patch.
