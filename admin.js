import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getFirestore,
    collection,
    getDocs,
    addDoc,
    doc,
    deleteDoc,
    updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
    getAuth,
    signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// =====================================
// FIREBASE CONFIGURATION
// =====================================
const firebaseConfig = {
    apiKey: "AIzaSyCyqVbz009_W67poKQgjHLuGsLQTUFHtHw",
    authDomain: "bahar-sports-f2a70.firebaseapp.com",
    projectId: "bahar-sports-f2a70",
    storageBucket: "bahar-sports-f2a70.firebasestorage.app",
    messagingSenderId: "254621686378",
    appId: "1:254621686378:web:4edfdf85c40362a51cc813"
};

// =====================================
// INITIALIZE FIREBASE
// =====================================
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// =====================================
// HELPER: COMPRESS GALLERY IMAGE
// =====================================
function compressImageFile(file, maxWidth = 650, quality = 0.65) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = function (e) {
            const img = new Image();
            img.onload = function () {
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }

                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, width, height);

                const compressedDataUrl = canvas.toDataURL("image/jpeg", quality);
                resolve(compressedDataUrl);
            };
            img.onerror = reject;
            img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// Single gallery upload trigger & handler
document.getElementById("pickSingleImgBtn")?.addEventListener("click", function () {
    document.getElementById("prodImgFile")?.click();
});

document.getElementById("prodImgFile")?.addEventListener("change", async function (e) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
        const compressedBase64 = await compressImageFile(file, 700, 0.7);
        document.getElementById("prodImg").value = compressedBase64;

        const previewBox = document.getElementById("singleImgPreviewBox");
        const previewImg = document.getElementById("singleImgPreview");
        const previewName = document.getElementById("singleImgName");

        if (previewImg) previewImg.src = compressedBase64;
        if (previewName) previewName.textContent = file.name;
        if (previewBox) previewBox.classList.add("show");
    } catch (err) {
        console.error("Image compression error:", err);
        alert("❌ Could not process selected image.");
    }
});

// Bulk row gallery image handler
window.handleBulkRowImage = async function (fileInput) {
    const file = fileInput.files?.[0];
    if (!file) return;

    const cell = fileInput.closest(".bulk-img-cell");
    const hiddenImg = cell?.querySelector(".bulk-img");
    const thumb = cell?.querySelector(".bulk-thumb");
    const pickBtn = cell?.querySelector(".bulk-pick-btn");

    try {
        const compressedBase64 = await compressImageFile(file, 600, 0.62);
        if (hiddenImg) hiddenImg.value = compressedBase64;
        if (thumb) {
            thumb.src = compressedBase64;
            thumb.classList.add("show");
        }
        if (pickBtn) {
            pickBtn.textContent = "✅ Image Added";
        }
    } catch (err) {
        console.error("Bulk image error:", err);
        alert("❌ Failed to load row image.");
    }
};

// =====================================
// CUSTOM CATEGORIES (ADD / LOAD / DELETE)
// =====================================
window.availableCategories = ["Shirt", "PANT", "T SHIRT"];
window.customCategoryDocs = [];

function renderAdminCategoryUI() {
    const baseCats = ["Shirt", "PANT", "T SHIRT"];
    const customNames = (window.customCategoryDocs || []).map(c => c.name);
    const mergedCats = [...baseCats, ...customNames.filter(n => !baseCats.includes(n))];
    window.availableCategories = mergedCats;

    // 1. Update Product Upload Category Dropdown (#prodCategory)
    const prodCatSelect = document.getElementById("prodCategory");
    if (prodCatSelect) {
        const previousSelection = prodCatSelect.value;
        prodCatSelect.innerHTML = mergedCats
            .map(cat => `<option value="${cat}">${cat}</option>`)
            .join("");

        if (previousSelection && mergedCats.includes(previousSelection)) {
            prodCatSelect.value = previousSelection;
        }
    }

    // 2. Update Bulk Upload Category Dropdowns (.bulk-category)
    const bulkCatSelects = document.querySelectorAll(".bulk-category");
    bulkCatSelects.forEach(sel => {
        const prevVal = sel.value;
        sel.innerHTML = mergedCats
            .map(cat => `<option value="${cat}">${cat}</option>`)
            .join("");
        if (prevVal && mergedCats.includes(prevVal)) {
            sel.value = prevVal;
        }
    });

    // 3. Update Custom Category Chips + Delete Buttons (#customCategoryList)
    const customListEl = document.getElementById("customCategoryList");
    if (customListEl) {
        if (!window.customCategoryDocs || window.customCategoryDocs.length === 0) {
            customListEl.innerHTML = `<span style="font-size:12px;color:#94a3b8;">No custom categories added yet.</span>`;
        } else {
            customListEl.innerHTML = window.customCategoryDocs
                .map(item => {
                    const safeName = String(item.name).replace(/'/g, "\\'").replace(/"/g, "&quot;");
                    return `
                        <span class="cat-chip" style="display:inline-flex;align-items:center;gap:8px;padding:6px 10px;border-radius:999px;font-size:12px;background:rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.35);color:#f0f9ff;">
                            <span>${item.name}</span>
                            <button type="button" title="Delete ${safeName}" onclick="deleteCustomCategory('${item.id}', '${safeName}')" style="width:auto;margin:0;padding:2px 6px;background:rgba(239,68,68,0.22);color:#fca5a5;border-radius:999px;font-size:11px;line-height:1.2;box-shadow:none;">✕ Delete</button>
                        </span>
                    `;
                })
                .join("");
        }
    }
}

window.renderCategoryOptions = renderAdminCategoryUI;

async function loadCustomCategories() {
    try {
        const snap = await getDocs(collection(db, "categories"));
        const docsList = [];
        snap.forEach((docSnap) => {
            const d = docSnap.data();
            if (d && d.name) {
                docsList.push({
                    id: docSnap.id,
                    name: String(d.name).trim()
                });
            }
        });

        window.customCategoryDocs = docsList;
        renderAdminCategoryUI();
    } catch (error) {
        console.error("Error loading custom categories:", error);
    }
}

document.getElementById("addCategoryBtn")?.addEventListener("click", async function () {
    const input = document.getElementById("newCategoryInput");
    if (!input) {
        alert("❌ Category input box (#newCategoryInput) not found!");
        return;
    }

    const catName = input.value.trim();
    if (!catName) {
        alert("❌ Please enter a category name!");
        input.focus();
        return;
    }

    const exists = (window.availableCategories || []).some(
        c => c.toLowerCase() === catName.toLowerCase()
    );
    if (exists) {
        alert(`❌ "${catName}" category already exists!`);
        return;
    }

    const addBtn = document.getElementById("addCategoryBtn");
    if (addBtn) {
        addBtn.disabled = true;
        addBtn.textContent = "Adding...";
    }

    try {
        const docRef = await addDoc(collection(db, "categories"), {
            name: catName,
            createdAt: new Date()
        });

        window.customCategoryDocs = [
            ...(window.customCategoryDocs || []),
            { id: docRef.id, name: catName }
        ];

        renderAdminCategoryUI();

        const prodCatSelect = document.getElementById("prodCategory");
        if (prodCatSelect) {
            prodCatSelect.value = catName;
        }

        input.value = "";
        alert(`✅ Category "${catName}" added!`);
    } catch (error) {
        console.error("Error adding category:", error);
        alert(`❌ Failed to add category (${error.code || "error"}): ${error.message}`);
    } finally {
        if (addBtn) {
            addBtn.disabled = false;
            addBtn.textContent = "Add";
        }
    }
});

window.deleteCustomCategory = async function (docId, catName) {
    if (!docId) {
        alert("❌ Category ID missing! Please refresh admin panel and try again.");
        return;
    }

    if (!confirm(`Delete custom category "${catName}"?`)) return;

    try {
        await deleteDoc(doc(db, "categories", String(docId)));
        window.customCategoryDocs = (window.customCategoryDocs || []).filter(
            item => item.id !== docId
        );
        renderAdminCategoryUI();
        alert(`✅ Category "${catName}" deleted!`);
    } catch (error) {
        console.error("Error deleting category:", error);
        alert(`❌ Failed to delete category (${error.code || "error"}): ${error.message}`);
    }
};

    
// =====================================
// ADMIN LOGIN
// =====================================
document.getElementById("loginBtn").addEventListener("click", function () {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value.trim();

    if (!email || !password) {
        alert("Please enter both email and password!");
        return;
    }

    signInWithEmailAndPassword(auth, email, password)
    .then(() => {
        alert("✅ Login Successful");
        document.getElementById("loginBox").style.display = "none";
        document.getElementById("dashboard").style.display = "block";
        loadCustomCategories();
        loadOrders();
        loadManageProducts();
    })
    .catch((error) => {
        console.error("Login Error:", error);
        alert("Login Failed: " + error.message);
    });
});

// =====================================
// UPLOAD NEW PRODUCT
// =====================================
document.getElementById("uploadBtn").addEventListener("click", async function () {
    const name = document.getElementById("prodName").value.trim();
    const price = Number(document.getElementById("prodPrice").value);
    const discountInput = document.getElementById("prodDiscountPrice");
    let discountPrice = null;

    if (discountInput) {
        const discountValue = discountInput.value.trim();
        if (discountValue !== "") {
            discountPrice = Number(discountValue);
        }
    }

    const category = document.getElementById("prodCategory").value;
    const stockStatus = document.getElementById("prodStockStatus").value;
    const img = document.getElementById("prodImg").value.trim();

    if (!name || !price || !img) {
        alert("Please fill in Product Name, Regular Price, and upload an image from gallery!");
        return;
    }

    if (discountPrice !== null && (isNaN(discountPrice) || discountPrice < 0 || discountPrice >= price)) {
        alert("Discount Price must be less than Regular Price!");
        return;
    }

    try {
        await addDoc(collection(db, "products"), {
            name: name,
            price: price,
            discountPrice: discountPrice,
            category: category,
            stockStatus: stockStatus,
            img: img,
            createdAt: new Date()
        });

        alert("✅ Product Uploaded Successfully!");

        document.getElementById("prodName").value = "";
        document.getElementById("prodPrice").value = "";
        if (discountInput) discountInput.value = "";
        document.getElementById("prodImg").value = "";
        if (document.getElementById("prodImgFile")) document.getElementById("prodImgFile").value = "";
        document.getElementById("singleImgPreviewBox")?.classList.remove("show");

        loadManageProducts();
    } catch (error) {
        console.error("Product Upload Error:", error);
        alert("❌ Error uploading product: " + error.message);
    }
});

// =====================================
// BULK UPLOAD PRODUCTS
// =====================================
document.getElementById("bulkUploadBtn").addEventListener("click", async function () {
    const rows = document.querySelectorAll("#bulkUploadBody tr.bulk-row");
    const productsToUpload = [];

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const name = row.querySelector(".bulk-name").value.trim();
        const priceRaw = row.querySelector(".bulk-price").value.trim();
        const discountRaw = row.querySelector(".bulk-discount").value.trim();
        const category = row.querySelector(".bulk-category").value;
        const stockStatus = row.querySelector(".bulk-stock").value;
        const img = row.querySelector(".bulk-img").value.trim();

        if (!name && !priceRaw && !discountRaw && !img) {
            continue;
        }

        const price = Number(priceRaw);
        if (!name || !price || price <= 0 || !img) {
            alert(`Row #${i + 1}: Please enter Product Name, valid Regular Price, and upload an Image!`);
            return;
        }

        let discountPrice = null;
        if (discountRaw !== "") {
            discountPrice = Number(discountRaw);
            if (isNaN(discountPrice) || discountPrice < 0 || discountPrice >= price) {
                alert(`Row #${i + 1}: Discount Price must be less than Regular Price!`);
                return;
            }
        }

        productsToUpload.push({
            name,
            price,
            discountPrice,
            category,
            stockStatus,
            img,
            createdAt: new Date()
        });
    }

    if (productsToUpload.length === 0) {
        alert("Please fill out at least one product row to upload!");
        return;
    }

    try {
        for (const item of productsToUpload) {
            await addDoc(collection(db, "products"), item);
        }

        alert(`✅ ${productsToUpload.length} products uploaded successfully!`);
        if (typeof resetBulkRows === "function") {
            resetBulkRows(8);
        }
        loadManageProducts();
    } catch (error) {
        console.error("Bulk Upload Error:", error);
        alert("❌ Error during bulk upload: " + error.message);
    }
});

// =====================================
// LOAD ORDERS
// =====================================
async function loadOrders() {
    const list = document.getElementById("orderList");
    if (!list) return;

    list.innerHTML = `<tr><td colspan="9" style="text-align:center;">Loading orders...</td></tr>`;

    try {
        const snapshot = await getDocs(collection(db, "orders"));
        list.innerHTML = "";

        if (snapshot.empty) {
            list.innerHTML = `<tr><td colspan="9" style="text-align:center;">No orders found.</td></tr>`;
            return;
        }

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const docId = docSnap.id;
            const trackingCode = data.trackingCode || data.orderId || docId.slice(0, 8).toUpperCase();
            const currentStatus = data.status || "Pending";

            const row = `
                <tr id="order-row-${docId}">
                    <td><strong style="color:#38bdf8;">${trackingCode}</strong></td>
                    <td>${data.name || "N/A"}</td>
                    <td>${data.phone || "N/A"}</td>
                    <td>${data.product || "N/A"}</td>
                    <td>${data.size || "N/A"}</td>
                    <td>${data.address || "N/A"}</td>
                    <td>${data.payment || "N/A"}</td>
                    <td>
                        <select id="order-status-${docId}" class="table-select">
                            <option value="Pending" ${currentStatus === "Pending" ? "selected" : ""}>Pending</option>
                            <option value="Confirmed" ${currentStatus === "Confirmed" ? "selected" : ""}>Confirmed</option>
                            <option value="Processing" ${currentStatus === "Processing" ? "selected" : ""}>Processing</option>
                            <option value="Shipped" ${currentStatus === "Shipped" ? "selected" : ""}>Shipped</option>
                            <option value="Delivered" ${currentStatus === "Delivered" ? "selected" : ""}>Delivered</option>
                            <option value="Cancelled" ${currentStatus === "Cancelled" ? "selected" : ""}>Cancelled</option>
                        </select>
                        <button class="table-confirm-btn" onclick="updateOrderStatus('${docId}')">Update</button>
                    </td>
                    <td>
                        <button class="table-confirm-btn" onclick="confirmAndDeleteOrder('${docId}')">Confirm</button>
                    </td>
                </tr>
            `;
            list.innerHTML += row;
        });
    } catch (error) {
        console.error("Error loading orders:", error);
        list.innerHTML = `<tr><td colspan="9" style="text-align:center; color:#f87171;">Failed to load orders.</td></tr>`;
    }
}

// =====================================
// UPDATE ORDER STATUS
// =====================================
window.updateOrderStatus = async function(docId) {
    const statusSelect = document.getElementById(`order-status-${docId}`);
    if (!statusSelect) {
        alert("❌ Status option not found!");
        return;
    }

    const newStatus = statusSelect.value;

    try {
        await updateDoc(doc(db, "orders", docId), { status: newStatus });
        alert("✅ Order status updated!");
        loadOrders();
    } catch (error) {
        console.error("Status update error:", error);
        alert("❌ Failed to update order status: " + error.message);
    }
};

// =====================================
// LOAD PRODUCTS
// =====================================
async function loadManageProducts() {
    try {
        const querySnapshot = await getDocs(collection(db, "products"));
        let manageList = document.getElementById("manageProductList");
        if (!manageList) return;

        manageList.innerHTML = "";

        if (querySnapshot.empty) {
            manageList.innerHTML = `<tr><td colspan="6" style="text-align:center;">No products found.</td></tr>`;
            return;
        }

        querySnapshot.forEach((documentSnapshot) => {
            let prod = documentSnapshot.data();
            let prodId = documentSnapshot.id;
            let currentStatus = prod.stockStatus || "In Stock";
            let currentDiscount = prod.discountPrice ?? "";

            let row = `
                <tr id="prod-row-${prodId}">
                    <td><img src="${prod.img}" width="50" style="border-radius:6px; object-fit:cover;"></td>
                    <td>${prod.name}</td>
                    <td>৳${prod.price}</td>
                    <td>
                        <input type="number" id="discount_${prodId}" class="table-input" value="${currentDiscount}" min="0" placeholder="No Discount">
                    </td>
                    <td>
                        <select id="status_${prodId}" class="table-select">
                            <option value="In Stock" ${currentStatus === "In Stock" ? "selected" : ""}>In Stock</option>
                            <option value="Stock Out" ${currentStatus === "Stock Out" ? "selected" : ""}>Stock Out</option>
                            <option value="M Size Stock Out" ${currentStatus === "M Size Stock Out" ? "selected" : ""}>M Size Stock Out</option>
                            <option value="L Size Stock Out" ${currentStatus === "L Size Stock Out" ? "selected" : ""}>L Size Stock Out</option>
                            <option value="XL Size Stock Out" ${currentStatus === "XL Size Stock Out" ? "selected" : ""}>XL Size Stock Out</option>
                            <option value="XXL Size Stock Out" ${currentStatus === "XXL Size Stock Out" ? "selected" : ""}>XXL Size Stock Out</option>
                            <option value="3XL Size Stock Out" ${currentStatus === "3XL Size Stock Out" ? "selected" : ""}>3XL Size Stock Out</option>
                        </select>
                    </td>
                    <td>
                        <div style="display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">
                            <button class="table-confirm-btn" onclick="updateProduct('${prodId}', ${Number(prod.price)})">Update</button>
                            <button class="remove-row-btn" onclick="deleteProductItem('${prodId}', '${String(prod.name || '').replace(/'/g, "\\'")}')">Delete</button>
                        </div>
                    </td>
                </tr>
            `;
            manageList.innerHTML += row;
        });
    } catch (error) {
        console.error("Error loading products for management: ", error);
    }
}

// =====================================
// UPDATE PRODUCT (DISCOUNT + STOCK)
// =====================================
window.updateProduct = async function(prodId, regularPrice) {
    let discountInput = document.getElementById(`discount_${prodId}`);
    let statusInput = document.getElementById(`status_${prodId}`);

    if (!discountInput || !statusInput) {
        alert("❌ Product controls not found.");
        return;
    }

    let discountValue = discountInput.value.trim();
    let discountPrice = discountValue === "" ? null : Number(discountValue);
    let selectedStatus = statusInput.value;

    if (discountPrice !== null && (isNaN(discountPrice) || discountPrice < 0 || discountPrice >= Number(regularPrice))) {
        alert("Discount Price must be less than Regular Price!");
        return;
    }

    try {
        const prodRef = doc(db, "products", prodId);
        await updateDoc(prodRef, {
            discountPrice: discountPrice,
            stockStatus: selectedStatus
        });

        alert("✅ Product updated successfully!");
        loadManageProducts();
    } catch (error) {
        console.error("Error updating product: ", error);
        alert("❌ Failed to update product: " + error.message);
    }
};

// =====================================
// DELETE PRODUCT
// =====================================
window.deleteProductItem = async function(prodId, prodName) {
    if (!confirm(`Are you sure you want to delete "${prodName}"?`)) return;

    try {
        await deleteDoc(doc(db, "products", prodId));
        document.getElementById(`prod-row-${prodId}`)?.remove();
        alert("✅ Product deleted successfully!");
    } catch (error) {
        console.error("Error deleting product:", error);
        alert("❌ Failed to delete product: " + error.message);
    }
};

// =====================================
// CONFIRM + DELETE ORDER
// =====================================
window.confirmAndDeleteOrder = async function(docId) {
    if (confirm("Are you sure you want to confirm and delete this order?")) {
        try {
            await deleteDoc(doc(db, "orders", docId));
            let rowElement = document.getElementById(`order-row-${docId}`);
            if (rowElement) {
                rowElement.remove();
            }
            alert("✅ Order confirmed and deleted successfully!");
        } catch (error) {
            console.error("Error deleting order: ", error);
            alert("❌ Failed to delete the order.");
        }
    }
};