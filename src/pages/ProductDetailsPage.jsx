import React, { useContext, useEffect, useRef, useState, useMemo } from "react";
import axios from "axios";
import SummaryApi from "../common";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router";
import { CiDeliveryTruck, CiBoxes } from "react-icons/ci";
import { TbTruckReturn } from "react-icons/tb";
import "../styles/ProductDetailsStyle.css";
import addToCart from "../helpers/addToCart";
import Context from "../context";
import UserProductCart from "../components/UserProductCart";
import { generateOptimizedVariants } from "../helpers/variantUtils";
import ProductQualityViz from "../components/ProductQualityViz";
import { EGtakeCommitment } from "../components/EGtakeCommitment";
import { MdOutlineArrowBackIos } from "react-icons/md";
import { FaArrowLeft } from "react-icons/fa6";
import { FaCartArrowDown } from "react-icons/fa";
import {
  IoChevronDown,
  IoChevronUp,
  IoAlertCircleOutline,
  IoCheckmarkCircle,
  IoFlaskOutline,
  IoLeafOutline,
  IoShieldCheckmarkOutline,
  IoSparkles,
  IoSparklesOutline,
  IoSunnyOutline,
  IoWaterOutline,
} from "react-icons/io5";
import ProductDetailsSkeleton from "../components/skeletonAnime/ProductDetailsSkeleton";
import { Helmet } from "react-helmet-async";
import {
  cleanShortDescription,
  getPrimaryProductImage,
  getProductIdFromRouteKey,
  productSeoKey,
  SITE_URL,
  slugifyProduct,
  toAbsoluteImageUrl,
} from "../helpers/productSeo";
import trackBasic from "../helpers/trackBasic";
import GuidedCoachmark from "../components/GuidedCoachmark";
import { trackMetaCommerceEvent } from "../helpers/metaPixel";
import CustomerChat from "../components/CustomerChat";
import ActionFeedbackModal from "../components/ActionFeedbackModal";
import { useDispatch, useSelector } from "react-redux";
import { setTrendingProductList } from "../store/trendingProductSlice";
import { normalizeProductCards, orderTrendingProducts } from "../helpers/homeProductCards";
import { FaFacebookMessenger } from "react-icons/fa6";
import { deliveryDiscountMessage } from "../common/deliveryDiscount";


/* =========================
   ✅ Web FullscreenImageModal (React)
   - click thumb => open modal
   - left/right navigation
   - wheel zoom (1~4)
   - drag pan when zoomed
   - double click zoom toggle
   ========================= */

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.emamexp2.testeasupload";

const MESSENGER_URL = "https://www.facebook.com/share/1CMsF42Jbo/?mibextid=wwXIfr"

const ensureHttps = (u = "") =>
  String(u || "")
    .replace(/^http:\/\//i, "https://")
    .replace(/ /g, "%20");

const formatSkinCareLabel = (value = "") =>
  String(value)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatOfferTime = (milliseconds) => {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${hours}h : ${String(minutes).padStart(2, "0")}m : ${String(seconds).padStart(2, "0")}s`;
};

const FreeDeliveryCountdown = ({
  endTime,
  campaign,
  isFreeDelivery,
  freeDeliveryCampaignEnabled,
}) => {
  const isCampaignOn = campaign?.campaingIsOn === true;
  const showOffer = isCampaignOn || isFreeDelivery;
  const showInstallButton = isCampaignOn && !freeDeliveryCampaignEnabled;

  const parsedEndTime = new Date(endTime).getTime();
  const hasValidEndTime = Boolean(endTime) && Number.isFinite(parsedEndTime);

  const [effectiveEndTime, setEffectiveEndTime] = useState(() =>
    hasValidEndTime && parsedEndTime > Date.now()
      ? parsedEndTime
      : Date.now() + 6 * 60 * 60 * 1000,
  );
  const [remainingTime, setRemainingTime] = useState(
    () => effectiveEndTime - Date.now(),
  );

  useEffect(() => {
    if (!hasValidEndTime) return;

    setEffectiveEndTime(
      parsedEndTime > Date.now()
        ? parsedEndTime
        : Date.now() + 6 * 60 * 60 * 1000,
    );
  }, [hasValidEndTime, parsedEndTime]);

  useEffect(() => {
    if (!showOffer || !hasValidEndTime) return;

    const updateRemainingTime = () => {
      const nextRemainingTime = effectiveEndTime - Date.now();

      if (nextRemainingTime <= 0) {
        const extendedEndTime = Date.now() + 6 * 60 * 60 * 1000;
        setEffectiveEndTime(extendedEndTime);
        setRemainingTime(extendedEndTime - Date.now());
        return;
      }

      setRemainingTime(nextRemainingTime);
    };

    updateRemainingTime();
    const intervalId = window.setInterval(updateRemainingTime, 1000);
    return () => window.clearInterval(intervalId);
  }, [effectiveEndTime, hasValidEndTime, showOffer]);

  if (!showOffer) return null;

  return (
    <a
      className="free-delivery-offer"
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <div className="free-delivery-offer__logo-wrap">
        <img
          className="free-delivery-offer__logo"
          src="/PyzaraWebIcone.png"
          alt="Pyzara"
          width="64"
          height="64"
        />
      </div>

      <div className="free-delivery-offer__content">
        <span className="free-delivery-offer__badge">✨ SPECIAL OFFER</span>

        <strong className="free-delivery-offer__title">
          {isCampaignOn ? campaign.headingTitle : "Free Delivery"}
        </strong>

        {isCampaignOn && (
          <p className="free-delivery-offer__description">{campaign.Ptitle}</p>
        )}
      </div>

      {(hasValidEndTime || showInstallButton) && (
        <div className="free-delivery-offer__footer">
          {hasValidEndTime && (
            <div className="free-delivery-offer__timer" role="timer" aria-live="off">
              <span className="free-delivery-offer__timer-label">
                ⏳ অফার শেষ হবে যেকোনো মুহূর্তে
              </span>
              <b className="free-delivery-offer__time">
                {formatOfferTime(remainingTime)}
              </b>
            </div>
          )}

          {showInstallButton && (
            <span className="free-delivery-offer__cta">
              Install App
              <span className="free-delivery-offer__arrow">→</span>
            </span>
          )}
        </div>
      )}
    </a>
  );
};


const FullscreenImageModal = ({
  visible,
  onClose,
  images = [],
  initialIndex = 0,
  title = "Photos",
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [drag, setDrag] = useState({ x: 0, y: 0 });

  const draggingRef = useRef(false);
  const startRef = useRef({ x: 0, y: 0, dx: 0, dy: 0 });

  useEffect(() => {
    if (!visible) return;
    setIndex(initialIndex);
    setScale(1);
    setDrag({ x: 0, y: 0 });
  }, [visible, initialIndex]);

  // ESC close
  useEffect(() => {
    if (!visible) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
      if (e.key === "ArrowLeft") setIndex((p) => Math.max(0, p - 1));
      if (e.key === "ArrowRight")
        setIndex((p) => Math.min(images.length - 1, p + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, images.length, onClose]);

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  const onWheel = (e) => {
    e.preventDefault();
    const next = clamp(scale + (e.deltaY < 0 ? 0.15 : -0.15), 1, 4);
    setScale(next);
    if (next === 1) setDrag({ x: 0, y: 0 });
  };

  const onMouseDown = (e) => {
    if (scale <= 1.01) return;
    draggingRef.current = true;
    startRef.current = { x: e.clientX, y: e.clientY, dx: drag.x, dy: drag.y };
  };

  const onMouseMove = (e) => {
    if (!draggingRef.current) return;
    const nx = startRef.current.dx + (e.clientX - startRef.current.x);
    const ny = startRef.current.dy + (e.clientY - startRef.current.y);
    setDrag({ x: nx, y: ny });
  };

  const onMouseUp = () => {
    draggingRef.current = false;
  };

  const onDoubleClick = () => {
    if (scale > 1.01) {
      setScale(1);
      setDrag({ x: 0, y: 0 });
    } else {
      setScale(2);
    }
  };

  const goPrev = () => {
    setIndex((p) => Math.max(0, p - 1));
    setScale(1);
    setDrag({ x: 0, y: 0 });
  };

  const goNext = () => {
    setIndex((p) => Math.min(images.length - 1, p + 1));
    setScale(1);
    setDrag({ x: 0, y: 0 });
  };

  if (!visible) return null;

  const safeImages = Array.isArray(images) ? images.map(ensureHttps) : [];
  const current = safeImages[index] || "";

  return (
    <div
      className="pd-viewer"
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
      role="dialog"
      aria-modal="true"
    >
      <div className="pd-viewer__top">
        <div className="pd-viewer__title">{title}</div>
        <div className="pd-viewer__count">
          {index + 1} / {safeImages.length}
        </div>
        <button
          className="pd-viewer__close"
          onClick={onClose}
          aria-label="Close"
        >
          ✕
        </button>
      </div>

      <button
        className="pd-viewer__nav left"
        onClick={goPrev}
        disabled={index === 0}
      >
        ‹
      </button>
      <button
        className="pd-viewer__nav right"
        onClick={goNext}
        disabled={index === safeImages.length - 1}
      >
        ›
      </button>

      <div
        className="pd-viewer__stage"
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        onDoubleClick={onDoubleClick}
        onClick={(e) => {
          // click on black area closes
          if (e.target.classList.contains("pd-viewer__stage")) onClose?.();
        }}
        role="presentation"
      >
        <img
          src={current}
          alt=""
          draggable={false}
          className="pd-viewer__img"
          style={{
            transform: `translate(${drag.x}px, ${drag.y}px) scale(${scale})`,
            cursor:
              scale > 1.01
                ? draggingRef.current
                  ? "grabbing"
                  : "grab"
                : "zoom-in",
          }}
        />
      </div>
    </div>
  );
};

// ✅ Stars (web)
const Stars = ({ value = 0 }) => {
  const v = Math.round(Number(value) || 0);
  return (
    <div style={{ display: "flex", gap: 2, marginTop: 4 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} style={{ color: i <= v ? "#FFD700" : "#BDBDBD" }}>
          ★
        </span>
      ))}
    </div>
  );
};

const ProductDetailsPage = () => {
  const param = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const routeKey = param?.id;
  const commonInfo = useSelector(
    (state) => state?.commonState?.commonInfoList || [],
  );
  const offerInfo = Array.isArray(commonInfo) ? commonInfo[0] : commonInfo;

  const handleBackNavigation = () => {
    const historyIndex = Number(window.history.state?.idx ?? 0);
    const openedInsideApp = location.key !== "default" && historyIndex > 0;

    if (openedInsideApp) {
      navigate(-1);
      return;
    }

    // A product link opened directly from Facebook/another app has no useful
    // in-app history entry. Keep the user in Pyzara instead of closing the tab.
    navigate("/", { replace: true });
  };

  const clientKey = import.meta.env.VITE_PUBLIC_CLIENT_KEY;
  if (!clientKey) {
    console.error("VITE_PUBLIC_CLIENT_KEY is missing");
  }

   const dispatch = useDispatch();
  const trendingProducts = useSelector(
    (state) => state.trendingProductState.productList,
  );
  const hasLoadedTrendingProducts = useSelector(
    (state) => state.trendingProductState.hasLoaded,
  );
  const orderedTrendingProducts = useMemo(
    () => orderTrendingProducts(trendingProducts),
    [trendingProducts],
  );

  useEffect(() => {
    if (hasLoadedTrendingProducts || trendingProducts.length > 0) return;

    const controller = new AbortController();
    const fetchTrendingProducts = async () => {
      try {
        const response = await fetch(SummaryApi.trending_product_cards.url, {
          headers: { "x-client-key": clientKey },
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Trending product request failed with status ${response.status}`);
        }
        const result = await response.json();
        if (!result.success || !Array.isArray(result.data)) {
          throw new Error(result.message || "Invalid trending product response");
        }
        dispatch(setTrendingProductList(normalizeProductCards(result.data)));
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Failed to fetch trending products:", error);
        }
      }
    };

    fetchTrendingProducts();
    return () => controller.abort();
  }, [clientKey, dispatch, hasLoadedTrendingProducts, trendingProducts.length]);

  const [data, setData] = useState({
    _id: "",
    productName: "",
    productCodeNumber: "",
    brandName: "",
    category: "",
    subCategory: "",
    description: "",
    describedImgUrl: "",
    price: 0,
    selling: 0,
    sold: 0,
    // api fields
    variants: [],
    sizeDetails: [], // ← ONLY this determines size availability
    totalStock: 0,
    qualityType: "",
    skinCareInfo: {
      productType: "",
      ingredients: [],
      suitableSkinTypes: [],
      targetConcerns: [],
      avoidFor: [],
      usageTime: "",
      texture: "",
      isNonComedogenic: false,
    },
  });

  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState(null);
  const [hasSelectedVariant, setHasSelectedVariant] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [allImages, setAllImages] = useState([]);
  // const [showDetails, setShowDetails] = useState(false);
  const [selectedImg, setSelectedImg] = useState(null);
  const [showRelatedProduct, setShowRelatedProduct] = useState([]);

  const [heightFeet, setHeightFeet] = useState("");
  const [heightInch, setHeightInch] = useState("");
  const [weight, setWeight] = useState("");
  const [waist, setWaist] = useState(""); // optional
  const [fitPreference, setFitPreference] = useState("regular");

  const [showAiSizeBox, setShowAiSizeBox] = useState(false);
  const [aiSizeLoading, setAiSizeLoading] = useState(false);
  const [aiSizeError, setAiSizeError] = useState("");
  const [aiSizeResult, setAiSizeResult] = useState(null);
  // ✅ Reviews state
  const [reviews, setReviews] = useState([]);

  const [hasScrolledForCoach, setHasScrolledForCoach] = useState(false);

  const { cartCountProduct, fetchUserAddToCart } = useContext(Context);
  // const currentUser = useSelector((state) => state.userState.user);
  // const [isOrdering, setIsOrdering] = useState(false);
  // const orderInProgress = useRef(false);

   const [cartModal, setCartModal] = useState({
    isOpen: false,
    title: "",
    message: "",
    highlightMessage: "",
    tone: "success",
    showCartLink: false,
  });

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY >= 120) setHasScrolledForCoach(true);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const [loading, setloading] = useState();

  // ✅ show top 3
  const previewReviews = useMemo(
    () => (Array.isArray(reviews) ? reviews.slice(0, 3) : []),
    [reviews],
  );

  // ✅ viewer state (RN same)
  const [showImageViewer, setShowImageViewer] = useState(false);
  const [viewerImages, setViewerImages] = useState([]); // string[]
  const [viewerIndex, setViewerIndex] = useState(0);

  const openViewer = (imagesArr, startIndex = 0) => {
    if (!Array.isArray(imagesArr) || imagesArr.length === 0) return;
    setViewerImages(imagesArr);
    setViewerIndex(Math.max(0, Math.min(startIndex, imagesArr.length - 1)));
    setShowImageViewer(true);
  };

  const imageSliderRef = useRef();
  // const { cartCountProduct, fetchUserAddToCart } = useContext(Context);

  // description block
  // ✅ Product Details preview state (RN style)
  const [isTruncated, setIsTruncated] = useState(false);
  const descBoxRef = useRef(null);

  // ✅ modal (same function name like RN)
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCommitment, setSelectedCommitment] = useState({
    title: "",
    detail: "",
  });

  const openCommitmentModal = (title, detail) => {
    setSelectedCommitment({ title, detail });
    setModalVisible(true);
  };

  const closeCommitmentModal = () => {
    setModalVisible(false);
  };

  useEffect(() => {
    if (!modalVisible) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeCommitmentModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalVisible]);


  // ✅ detect truncation (after description changes)
  useEffect(() => {
    const el = descBoxRef.current;
    if (!el) return;
    // if content taller than visible height => truncated
    setIsTruncated(el.scrollHeight > el.clientHeight + 2);
  }, [data?.description]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    setloading(true);
    (async () => {
      let d = {};
      const productId = getProductIdFromRouteKey(routeKey);

      if (productId) {
        const response = await fetch(SummaryApi.product_details.url, {
          method: SummaryApi.product_details.method,
          headers: {
            "x-client-key": clientKey,
            "content-type": "application/json",
          },
          body: JSON.stringify({ productId }),
        });
        const result = await response.json();

        if (result?.success) d = result.data || {};
      } else {
         // Backward compatibility for old name-only URLs. Do not send a slug to
        // the ObjectId-only endpoint because the backend correctly rejects it.
        const allRes = await fetch(SummaryApi.get_product.url, {
          credentials: "include",
          headers: {
            "x-client-key": clientKey,
          },
        });
        const allJson = await allRes.json();
        const allProducts = Array.isArray(allJson?.data) ? allJson.data : [];
        d =
          allProducts.find((p) =>
           [p?.slug, slugifyProduct(p?.productName)].includes(routeKey),
          ) || {};
      }
      if (!d?._id) {
        setloading(false);
        return;
      }
      // if (!result?.success) return;

      // const d = result.data || {};
      setData(d);
      trackBasic("product_view", { subCategory: d?.subCategory || d?.category });

      // trackMetaCommerceEvent("ViewContent", {
      //   content_type: "product",
      //   content_ids: [String(d._id)],
      //   content_name: d.productName,
      //   content_category: d.category,
      //   value: Number(d.selling ?? d.price) || 0,
      //   contents: [
      //     {
      //       id: String(d._id),
      //       quantity: 1,
      //       item_price: Number(d.selling ?? d.price) || 0,
      //     },
      //   ],
      // });
      const META_VALUE_RATIO = 0.5;

trackMetaCommerceEvent("ViewContent", {
  content_type: "product",
  content_ids: [String(d._id)],
  content_name: d.productName,
  content_category: d.category,

  value: (Number(d.selling ?? d.price) || 0) * META_VALUE_RATIO,

  contents: [
    {
      id: String(d._id),
      quantity: 1,
      item_price:
        (Number(d.selling ?? d.price) || 0) * META_VALUE_RATIO,
    },
  ],
});
      setloading(false);

      
      
      const images = (d.variants || []).flatMap((v) => v.images || []);
      const clickedImage = location?.state?.selectedImage;
      const preferredImage = images.includes(clickedImage)
        ? clickedImage
        : images[0] || null;
      setAllImages(images);
      // setSelectedImg(images[0] || null);
      // setSelectedVariantIndex(0);
      setSelectedImg(preferredImage);
      setSelectedImageIndex(
        Math.max(
          0,
          images.findIndex((im) => im === preferredImage),
        ),
      );

      const preferredVariantIndex = (d.variants || []).findIndex((v) =>
        (v.images || []).includes(preferredImage),
      );
      setSelectedVariantIndex(
        preferredVariantIndex >= 0 ? preferredVariantIndex : 0,
      );
      setSelectedSize(null);
      // setHasSelectedVariant(false);
      setHasSelectedVariant(
          Boolean(clickedImage) && preferredVariantIndex >= 0
        );

      const res = await fetch(SummaryApi.category_wish_product.url, {
        method: SummaryApi.category_wish_product.method,
        headers: { "x-client-key": clientKey,
           "content-type": "application/json" },
        body: JSON.stringify({ category: d.category }),
      });
      const reco = await res.json();
      const optimized = generateOptimizedVariants(reco.data);
      setShowRelatedProduct(optimized || []);
    })();
  }, [clientKey, location?.state?.selectedImage, routeKey]);

  // ✅ Fetch product reviews (after product loaded)
  useEffect(() => {
    if (!data?._id) return;

    const controller = new AbortController();

    (async () => {
      try {
        const res = await axios.get(SummaryApi.get_product_reviews(data._id), {
          signal: controller.signal,
        });

        if (res?.data?.success) {
          setReviews(res.data.data || []);
        } else {
          setReviews([]);
        }
      } catch (e) {
        console.log(e);

        setReviews([]);
      }
    })();

    return () => controller.abort();
  }, [data?._id]);

  const selectedVariant = data.variants[selectedVariantIndex] || {};

  // check in variant (productName/price/selling) if have it will be update
  let updateProductName = selectedVariant?.SpcProductName
    ? selectedVariant.SpcProductName
    : data.productName;
  let updateSelling = selectedVariant?.SpcSelling
    ? selectedVariant.SpcSelling
    : data.selling;
  let UpdatePrice = selectedVariant?.SpcPrice
    ? selectedVariant.SpcPrice
    : data.price;

  const variantSizes = selectedVariant.sizes || [];

  // ---------- SIZE AVAILABILITY (ONLY FROM sizeDetails) ----------
  const hasSizes =
    Array.isArray(data.sizeDetails) && data.sizeDetails.length > 0;

  // show these sizes in UI (ONLY from sizeDetails)
  const AVAILABLE_SIZES = useMemo(
    () => (hasSizes ? data.sizeDetails.map((s) => s.size) : []),
    [hasSizes, data.sizeDetails],
  );

  // stock for a selected size (look up in current variant's sizes)
  const getStockBySize = (size) => {
    const s = variantSizes.find((x) => x.size === size);
    return s ? s.stock : 0;
  };

  // simple (no-size) stock: prefer totalStock, else sum variant stocks, else 1
  const getSimpleStock = useMemo(() => {
    if (typeof data.totalStock === "number") return data.totalStock;
    const sumVariant = (data.variants || []).reduce((acc, v) => {
      const sum = (v.sizes || []).reduce(
        (a, s) => a + (Number(s.stock) || 0),
        0,
      );
      return acc + sum;
    }, 0);
    return sumVariant || 1;
  }, [data.totalStock, data.variants]);

  const discount =
    UpdatePrice && updateSelling
      ? Math.floor(((UpdatePrice - updateSelling) / UpdatePrice) * 100)
      : 0;

  const addToCartHandle = async () => {

    if (!validatePurchaseSelection()) return;

  //  const hasVariantChoices = (data.variants || []).length > 1;
  //   const missingSelections = [];

  //   if (hasSizes && !selectedSize) missingSelections.push("সাইজ");
  //   if (hasVariantChoices && !hasSelectedVariant) {
  //     const variantLabel = (data.variants || []).some((variant) => variant.color)
  //       ? "কালার"
  //       : "টাইপ";
  //     missingSelections.push(variantLabel);
  //   }

  //   if (missingSelections.length > 0) {
  //     setCartModal({
  //       isOpen: true,
  //       title: "পছন্দ নির্বাচন করুন",
  //       message: `দয়া করে পণ্যের পছন্দের ${missingSelections.join(" ও ")} নির্বাচন করুন।`,
  //       tone: "warning",
  //       showCartLink: false,
  //     });
  //     return;
  //   }
    const added = await addToCart({
      productId: data._id,
      productName: updateProductName,
      size: hasSizes ? selectedSize : undefined,
      color: selectedVariant.color,
      image: selectedImg,
      price: UpdatePrice,
      selling: updateSelling,
      isFreeDelivery: data.isFreeDelivery === true,
      subCategory: data?.subCategory || data?.category,
     showToast: false,
    });
    if (added) {
      // const nextCartCount = cartCountProduct + 1;
      // const qualifiesForDhakaFreeDelivery = nextCartCount >= 2;
      // const qualifiesForBDFreeDelivery = nextCartCount >= 3;

      await fetchUserAddToCart();
      setCartModal({
        isOpen: true,
        title: "Add to cart",
        message: "পণ্যটি সফলভাবে কার্টে যোগ হয়েছে।",
        highlightMessage:deliveryDiscountMessage,
      //   highlightMessage: qualifiesForBDFreeDelivery
      //     ? `🎉 অভিনন্দন! এখন সারা বাংলাদেশে ফ্রি হোম ডেলিভারি পাবেন।
      // অফারটি সীমিত সময়ের জন্য—মিস করবেন না!`
      //     : qualifiesForDhakaFreeDelivery
      //       ? `🎉 অভিনন্দন! ঢাকায় ফ্রি ডেলিভারি পাবেন।
      // ঢাকার বাইরে ফ্রি ডেলিভারি পেতে আরও ১টি পণ্য যোগ করুন।`
      //       : `ঢাকার ভিতরে ২টি বা তার বেশি পণ্য অর্ডার করলে ফ্রি ডেলিভারি।

      // ঢাকার বাইরে ৩টি বা তার বেশি পণ্য অর্ডার করলে ফ্রি ডেলিভারি।`,

        tone: "success",
        showCartLink: true,
      });
      return;
    }

    setCartModal({
      isOpen: true,
      title: "কার্টে যোগ করা যায়নি",
      message: "পণ্যটি আগে থেকেই কার্টে থাকতে পারে। অনুগ্রহ করে কার্ট পেজ দেখুন অথবা আবার চেষ্টা করুন।",
      tone: "warning",
      showCartLink: true,
    });
  };

  const validatePurchaseSelection = () => {
  const hasVariantChoices = (data.variants || []).length > 1;
  const missingSelections = [];

  if (hasSizes && !selectedSize) missingSelections.push("সাইজ");
  if (hasVariantChoices && !hasSelectedVariant) {
    const variantLabel = (data.variants || []).some((variant) => variant.color)
      ? "কালার"
      : "টাইপ";
    missingSelections.push(variantLabel);
  }

  if (missingSelections.length > 0) {
    setCartModal({
      isOpen: true,
      title: "পছন্দ নির্বাচন করুন",
      message: `দয়া করে পণ্যের পছন্দের ${missingSelections.join(" ও ")} নির্বাচন করুন।`,
      tone: "warning",
      showCartLink: false,
    });
    return false;
  }

  return true;
};

// const handleOrderNow = async () => {
//   if (!data._id || buttonState.disabled || orderInProgress.current) return;
//   if (!validatePurchaseSelection()) return;

//   const checkoutState = {
//     selectedItemsDetails: [{
//       productId: {
//         _id: data._id,
//         productName: updateProductName,
//         productCodeNumber: data.productCodeNumber,
//         price: UpdatePrice,
//         selling: updateSelling,
//       },
//       productName: updateProductName,
//       price: UpdatePrice,
//       selling: updateSelling,
//       isFreeDelivery: data.isFreeDelivery === true,
//       image: selectedVariant.images?.[0] || selectedImg,
//       size: hasSizes ? selectedSize : undefined,
//       color: selectedVariant.color,
//       quantity: 1,
//     }],
//   };

//   if (localStorage.getItem("authToken") || currentUser?._id || currentUser?.email) {
//     navigate("/checkout", { state: checkoutState });
//     return;
//   }

//   orderInProgress.current = true;
//   setIsOrdering(true);

//   try {
//     await signInAsGuest();
//     void fetchUserDetails();
//     navigate("/checkout", { state: checkoutState });
//   } catch {
//     navigate("/sign-up", { state: { from: "/checkout", checkoutState } });
//   } finally {
//     orderInProgress.current = false;
//     setIsOrdering(false);
//   }
// };

const handleOrderNow = () => {
  if (!data._id || buttonState.disabled) return;
  if (!validatePurchaseSelection()) return;

  const checkoutState = {
    selectedItemsDetails: [
      {
        productId: {
          _id: data._id,
          productName: updateProductName,
          productCodeNumber: data.productCodeNumber,
          price: UpdatePrice,
          selling: updateSelling,
        },
        productName: updateProductName,
        price: UpdatePrice,
        selling: updateSelling,
        isFreeDelivery: data.isFreeDelivery === true,
        image: selectedVariant.images?.[0] || selectedImg,
        size: hasSizes ? selectedSize : undefined,
        color: selectedVariant.color,
        quantity: 1,
      },
    ],
  };

  navigate("/checkout", { state: checkoutState });
};

  // -------- Button label & disabled (matches your rule) --------
  const buttonState = (() => {
    if (hasSizes) {
      // has sizeDetails ⇒ must select size first
      if (!selectedSize) return { label: "Add to cart", disabled: false };
      const stk = getStockBySize(selectedSize);
       if (selectedSize && stk <= 0)
        return { label: "Out of Stock", disabled: true };
      // if (stk <= 0) return { label: "Out of Stock", disabled: true };
      return { label: "Add to cart", disabled: false };
    }
    // no sizeDetails ⇒ direct Add to cart
    if (!getSimpleStock || getSimpleStock <= 0)
      return { label: "Out of Stock", disabled: true };
    return { label: "Add to cart", disabled: false };
  })();

  const handleAiSizeSubmit = async (e) => {
    e.preventDefault();

    if (!heightFeet || !weight) {
      setAiSizeError("উচ্চতা এবং ওজন অবশ্যই দিতে হবে।");
      return;
    }

    if (!Array.isArray(data?.sizeDetails) || data.sizeDetails.length === 0) {
      setAiSizeError("এই product এর size chart পাওয়া যায়নি।");
      return;
    }

    setAiSizeLoading(true);
    setAiSizeError("");
    setAiSizeResult(null);

    const cleanSizeChart = data.sizeDetails.map((item) => ({
      size: item.size,
      chest: Number(item.chest || 0),
      length: Number(item.length || 0),
      shoulder: Number(item.shoulder || 0),
      sleeve: Number(item.sleeve || 0),
      unit: item.unit === "inche" ? "inch" : item.unit || "inch",
    }));

    const totalHeightInch =
      Number(heightFeet || 0) * 12 + Number(heightInch || 0);

    const payload = {
      productName: data?.productName || "",
      category: data?.category || "",
      productType: data?.subCategory || data?.category || "",

      sizeChart: cleanSizeChart,

      customerInfo: {
        heightFeet: Number(heightFeet),
        heightInch: Number(heightInch || 0),
        totalHeightInch,
        weight: Number(weight),
        waist: waist ? Number(waist) : null, // optional
      },

      fitPreference: fitPreference || "regular",
    };


    try {
      const response = await fetch(SummaryApi.ai_size_recommend.url, {
        method: SummaryApi.ai_size_recommend.method,
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "AI size suggestion failed");
      }

      setAiSizeResult(result?.data || null);
    } catch (error) {
      setAiSizeError(error?.message || "AI size suggestion failed");
    } finally {
      setAiSizeLoading(false);
    }
  };

  // skin care info
  const skinCareInfo = data?.skinCareInfo
  const skinIngredients = Array.isArray(skinCareInfo?.ingredients)
    ? skinCareInfo.ingredients
    : [];
  const skinTypes = Array.isArray(skinCareInfo?.suitableSkinTypes)
    ? skinCareInfo.suitableSkinTypes
    : [];
  const targetConcerns = Array.isArray(skinCareInfo?.targetConcerns)
    ? skinCareInfo.targetConcerns
    : [];
  const avoidFor = Array.isArray(skinCareInfo?.avoidFor)
    ? skinCareInfo.avoidFor
    : [];

  const hasSkinCareInfo = Boolean(
    (skinCareInfo?.productType || "").trim() ||
      skinIngredients.length ||
      skinTypes.length ||
      targetConcerns.length ||
      avoidFor.length ||
      (skinCareInfo?.usageTime || "").trim() ||
      (skinCareInfo?.texture || "").trim() ||
      skinCareInfo?.isNonComedogenic === true,
  );

  // ✅ SEO: update product title, meta description, canonical, OG, Twitter, Product Schema
  useEffect(() => {
    if (!data?.productName) return;

    const productTitle = selectedVariant?.SpcProductName
      ? selectedVariant.SpcProductName
      : data.productName;

    const shortDescription = cleanShortDescription({ ...data, productName: productTitle });

    const seoKey = productSeoKey(data);
    const productUrl = `${SITE_URL}/product/${seoKey}`;
    const productImage = toAbsoluteImageUrl(selectedImg || getPrimaryProductImage(data));

    const productPrice = Number(updateSelling || data?.selling || 0); //test

    // ✅ Helper: meta tag set/update
    const setMetaTag = (selector, attrName, attrValue, content) => {
      let tag = document.querySelector(selector);

      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attrName, attrValue);
        document.head.appendChild(tag);
      }

      tag.setAttribute("content", content);
    };

    // ✅ Page title
    document.title = `${productTitle} | Pyzara Bangladesh`;

    // ✅ Basic meta description
    setMetaTag(
      'meta[name="description"]',
      "name",
      "description",
      shortDescription,
    );

    // ✅ Canonical URL
    let canonical = document.querySelector('link[rel="canonical"]');

    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }

    canonical.setAttribute("href", productUrl);

    // ✅ Open Graph meta
    setMetaTag("meta[property='og:type']", "property", "og:type", "product");
    setMetaTag(
      "meta[property='og:site_name']",
      "property",
      "og:site_name",
      "Pyzara",
    );
    setMetaTag("meta[property='og:url']", "property", "og:url", productUrl);
    setMetaTag(
      "meta[property='og:title']",
      "property",
      "og:title",
      `${productTitle} | Pyzara`,
    );
    setMetaTag(
      "meta[property='og:description']",
      "property",
      "og:description",
      shortDescription,
    );
    setMetaTag(
      "meta[property='og:image']",
      "property",
      "og:image",
      productImage,
    );
    setMetaTag(
      "meta[property='og:image:alt']",
      "property",
      "og:image:alt",
      productTitle,
    );

    // ✅ Twitter meta
    setMetaTag(
      "meta[name='twitter:card']",
      "name",
      "twitter:card",
      "summary_large_image",
    );
    setMetaTag("meta[name='twitter:url']", "name", "twitter:url", productUrl);
    setMetaTag(
      "meta[name='twitter:title']",
      "name",
      "twitter:title",
      `${productTitle} | Pyzara`,
    );
    setMetaTag(
      "meta[name='twitter:description']",
      "name",
      "twitter:description",
      shortDescription,
    );
    setMetaTag(
      "meta[name='twitter:image']",
      "name",
      "twitter:image",
      productImage,
    );
    setMetaTag(
      "meta[name='twitter:image:alt']",
      "name",
      "twitter:image:alt",
      productTitle,
    );

    // ✅ Product JSON-LD Schema
    const oldProductSchema = document.getElementById("product-json-ld");
    if (oldProductSchema) {
      oldProductSchema.remove();
    }

    const productSchema = document.createElement("script");
    productSchema.type = "application/ld+json";
    productSchema.id = "product-json-ld";

    productSchema.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Product",
      name: productTitle,
      description: shortDescription,
      image: productImage ? [productImage] : [],
      brand: {
        "@type": "Brand",
        name: data?.brandName || "Pyzara",
      },
      sku: data?.productCodeNumber || data?._id || param?.id,
      category: data?.category || data?.subCategory || "Online Shopping",
      offers: {
        "@type": "Offer",
        url: productUrl,
        priceCurrency: "BDT",
        price: productPrice,
        availability: Number(data?.totalStock || 0) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        seller: {
          "@type": "Organization",
          name: "Pyzara",
        },
      },
    });

    document.head.appendChild(productSchema);

    // ✅ Cleanup when product page unmount/change
    return () => {
      const oldSchema = document.getElementById("product-json-ld");
      if (oldSchema) {
        oldSchema.remove();
      }
    };
  }, [
    data?.productName,
    data?.description,
    data?.brandName,
    data?.productCodeNumber,
    data?._id,
    data?.category,
    data?.subCategory,
    data?.totalStock,
    data?.selling,
    selectedVariant?.SpcProductName,
    selectedImg,
    allImages,
    updateSelling,
    routeKey,
  ]);

  if (!data || loading) {
    return <ProductDetailsSkeleton />;
  }
   const productTitle = updateProductName;
  const shortDescription = cleanShortDescription({ ...data, productName: productTitle });
  const canonicalUrl = `${SITE_URL}/product/${productSeoKey(data)}`;
  const productImage = toAbsoluteImageUrl(selectedImg || getPrimaryProductImage(data));

   const productDescriptionText = String(data?.description || "")
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n");
  // onClick={window.scrollTo({ top: 0, behavior: "auto" })}


  const productName = updateProductName || data.productName;
  const messengerUrl = MESSENGER_URL ? new URL(MESSENGER_URL) : null;

  if (messengerUrl && productName) {
    messengerUrl.searchParams.set("ref", productName);
  }


  return (
    <div className="product-details-container">
      <Helmet>
        <title>{`${productTitle}`}</title>
        <link rel="canonical" href={canonicalUrl} />
        <meta name="robots" content="index,follow" />
        <meta name="description" content={shortDescription} />
        <meta property="og:type" content="product" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:title" content={`${productTitle}`} />
        <meta property="og:description" content={shortDescription} />
        <meta property="og:image" content={productImage} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${productTitle}`} />
        <meta name="twitter:description" content={shortDescription} />
        <meta name="twitter:image" content={productImage} />
      </Helmet>
      {/* back button */}
      <button
        type="button"
        className="p-back-button"
         onClick={handleBackNavigation}
        aria-label="Go back or return to home"
        title="Go back"
      >
        <FaArrowLeft className="p-back-icon" aria-hidden="true" />
      </button>
      {/* Image gallery */}
      <div className="product-image-wrapper">
        <div className="thumbnail-list-vertical">
          {allImages.map((img, index) => (
            <img
              key={index}
              src={img}
              className={`thumbnail-image-vertical ${
                selectedImageIndex === index ? "active-thumbnail" : ""
              }`}
              onClick={() => {
                setSelectedImg(img);
                setSelectedImageIndex(index);
                const variantIndex = (data.variants || []).findIndex((v) =>
                  (v.images || []).includes(img),
                );
                if (
                  variantIndex !== -1 &&
                  variantIndex !== selectedVariantIndex
                ) {
                  setSelectedVariantIndex(variantIndex);
                  setHasSelectedVariant(true);
                  setSelectedSize(null);
                }
              }}
              alt={updateProductName || data.productName || "Pyzara product"}
            />
          ))}
        </div>

        {/* for desktop size */}
        <div className="big-image">
          {selectedImg ? (
            <img
              src={selectedImg}
              alt={updateProductName || data.productName || "Pyzara product"}
            />
          ) : null}
        </div>
      </div>

      {/* Mobile slider */}
      <div className="product-image-slider-container">
        <div
          className="product-image-slider"
          ref={imageSliderRef}
          onScroll={(e) => {
            const el = e.target;
            const currentIndex = Math.round(el.scrollLeft / el.clientWidth);
            const currentImage = allImages[currentIndex];
            if (currentImage) {
              setSelectedImg(currentImage);
              setSelectedImageIndex(currentIndex);
            }

            const variantIndex = (data.variants || []).findIndex((v) =>
              (v.images || []).includes(currentImage),
            );
            if (variantIndex !== -1 && variantIndex !== selectedVariantIndex) {
              setSelectedVariantIndex(variantIndex);
              setHasSelectedVariant(true);
              setSelectedSize(null);
            }
          }}
        >
          {/* {allImages.map((img, index) => (
            <div key={index} className="product-image-slide">
              <img
                src={selectedImg}
                alt={`${updateProductName || data.productName || "Pyzara product"} thumbnail ${index + 1}`}
              />
            </div>
          ))} */}
          {allImages.map((img, index) => (
            <div key={index} className="product-image-slide">
              <img
                src={img}
                alt={`${updateProductName || data.productName || "Pyzara product"} thumbnail ${index + 1}`}
              />
            </div>
          ))}
        </div>

        <div className="image-count-indicator">
          {Math.max(1, allImages.indexOf(selectedImg) + 1)}/
          {allImages.length || 1}
        </div>
      </div>

      <div className="item-counter">
        Variant{" "}
        {Math.min(selectedVariantIndex + 1, (data.variants || []).length)}/
        {(data.variants || []).length}
      </div>

      {/* Price */}
      <div className="product-price-info">
        <span className="selling-price">
          {/* <span style={{paddingLeft:"10px", fontSize:"20px", paddingRight:"4px", color: "red"}}>৳</span> */}
          {updateSelling}
          <span style={{fontSize:"24px", color: "black",paddingLeft:"2px" }}>TK</span>
        </span>
        {discount > 0 && <span className="discount"> {discount}%OFF</span>}
        {UpdatePrice ? (
          <span className="original-price">৳{UpdatePrice}</span>
        ) : null}
         {data?.sold > 0 &&  <span className="sold-badge">Sold: {Number(data?.sold || 0)}</span>}
      </div>
      <h1 className="product-name">{updateProductName}</h1>

      {selectedVariant.color && (
        <div className="color-info">Color: {selectedVariant.color}</div>
      )}

      {/* Color thumbnails */}
      <div className="color-selector-thumbnail">
        {(data.variants || []).map((variant, idx) => {
          const thumbImage = variant.images?.[0] || null;
          const isOutOfStock =
            Array.isArray(variant.sizes) &&
            !variant.sizes.some((size) => Number(size?.stock) > 0);
          return (
            <div
              key={idx}
              className={`thumbnail-color-box ${
                 hasSelectedVariant && idx === selectedVariantIndex ? "active" : ""
              }`}
              onClick={() => {
                setSelectedVariantIndex(idx);
                setHasSelectedVariant(true);
                setSelectedSize(null);

                const newImages = data.variants[idx]?.images || [];
                if (newImages.length > 0) {
                  const firstImg = newImages[0];
                  setSelectedImg(firstImg);
                  setSelectedImageIndex(
                    Math.max(
                      0,
                      allImages.findIndex((im) => im === firstImg),
                    ),
                  );

                  const imgIndex = allImages.findIndex((im) => im === firstImg);
                  if (imageSliderRef.current && imgIndex !== -1) {
                    const el = imageSliderRef.current;
                    const slideWidth = el.clientWidth;
                    el.scrollTo({
                      left: imgIndex * slideWidth,
                      behavior: "instant",
                    });
                  }
                }
              }}
            >
              {thumbImage && (
                <img src={thumbImage} alt={variant.color || "variant"} />
              )}

              {isOutOfStock && (
                <span className="thumbnail-color-stock-badge">Out of Stock</span>
              )}
            </div>
          );
        })}
      </div>

      {/* ===== Sizes UI — ONLY when sizeDetails exist ===== */}
      {hasSizes && AVAILABLE_SIZES.length > 0 && (
        <div className="size-section">
          <div className="size-header">
            <p style={{ marginLeft: "5px" }}>Size</p>
          </div>
          <div className="size-options">
            {AVAILABLE_SIZES.map((size) => {
              const stock = getStockBySize(size);
              const disabled = stock === 0;
              return (
                <div
                  key={size}
                  className={`size-box ${
                    selectedSize === size ? "selected-size" : ""
                  }`}
                  onClick={() => !disabled && setSelectedSize(size)}
                  style={{
                    cursor: disabled ? "not-allowed" : "pointer",
                    opacity: disabled ? 0.4 : 1,
                  }}
                >
                  {size}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Size details box (only if hasSizes) */}
      {hasSizes && selectedSize && (
        <div className="size-detail-box">
          <div className="size-detail-title">Size: {selectedSize} Details</div>
          {(() => {
            const row = (data.sizeDetails || []).find(
              (s) => s.size === selectedSize,
            );
            if (!row)
              return (
                <div className="size-detail-text">
                  No details for this size.
                </div>
              );
            const unit = row.unit ? ` ${row.unit}` : "";
            return (
              <>
                <div className="size-detail-text">
                  Length: {row.length ?? "-"}
                  {unit}
                </div>
                <div className="size-detail-text">
                  Chest: {row.chest ?? "-"}
                  {unit}
                </div>
                {"sleeve" in row && (
                  <div className="size-detail-text">
                    Sleeve: {row.sleeve ?? "-"}
                    {unit}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* Stock info (size-mode only) */}
      {hasSizes && (
        <div className="stock-info">
          {selectedSize
            ? getStockBySize(selectedSize) > 0
              ? `In Stock: ${getStockBySize(selectedSize)}`
              : "Out of Stock"
            : "Please select a size"}
        </div>
      )}

      {hasSizes && (
        <div className="ai-size-helper-wrap">
          <button
            type="button"
            className="ai-size-helper-toggle-btn"
            onClick={() => {
              setShowAiSizeBox((prev) => !prev);
              setAiSizeError("");
            }}
          >
           <span className="ai-size-toggle-left">
              <IoSparklesOutline size={18} />
              <span>
                <span className="ai-size-toggle-title">AI Size Helper</span>
                <span className="ai-size-toggle-sub">
                  আপনার height/weight দিয়ে best size খুঁজুন
                </span>
              </span>
            </span>
            {showAiSizeBox ? (
              <IoChevronUp className="ai-size-toggle-icon" size={20} />
            ) : (
              <IoChevronDown className="ai-size-toggle-icon" size={20} />
            )}
          </button>

          {showAiSizeBox && (
            <div className="ai-size-helper-card">

              {!Array.isArray(data?.sizeDetails) ||
              data.sizeDetails.length === 0 ? (
                <p className="ai-size-helper-error">
                  এই product এর size chart পাওয়া যায়নি।
                </p>
              ) : (
                <form className="ai-size-form" onSubmit={handleAiSizeSubmit}>
                  <div className="ai-size-row">
                    <div className="ai-size-field">
                      <label>আপনার উচ্চতা</label>
                      <div className="ai-height-group">
                         <div className="ai-input-with-unit">
                          <input
                            type="number"
                            value={heightFeet}
                            onChange={(e) => setHeightFeet(e.target.value)}
                            placeholder="0"
                            min="1"
                            max="7"
                            maxLength={1}
                          />
                          <span>ft</span>
                        </div>
                        <div className="ai-input-with-unit">
                          <input
                            type="number"
                            value={heightInch}
                            onChange={(e) => setHeightInch(e.target.value)}
                            placeholder="0"
                            min="0"
                            max="11"
                            maxLength={2}
                          />
                          <span>in</span>
                        </div>
                      </div>
                    </div>

                    <div className="ai-size-field">
                      <label>আপনার ওজন (kg)</label>
                      <div className="ai-input-with-unit">
                        <input
                          type="number"
                          value={weight}
                          onChange={(e) => setWeight(e.target.value)}
                          placeholder="যেমন: 65"
                          min="1"
                        />
                        <span>kg</span>
                      </div>
                    </div>
                  </div>

                  <div className="ai-size-field ai-size-field-full">
                    <label>
                      কোমরের মাপ (inch) <span>Optional</span>
                    </label>
                    <div className="ai-input-with-unit">
                      <input
                        type="number"
                        value={waist}
                        onChange={(e) => setWaist(e.target.value)}
                        placeholder="যেমন: 32"
                        min="1"
                      />
                      <span>inch</span>
                    </div>
                  </div>

                  <div className="ai-size-field ai-size-field-full">
                    <label>আপনি কেমন fit চান?</label>
                    <div className="fit-chip-row">
                      {[
                        { label: "Slim Fit", value: "slim" },
                        { label: "Regular Fit", value: "regular" },
                        { label: "Loose Fit", value: "loose" },
                      ].map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          className={`fit-chip${
                            fitPreference === item.value
                              ? " active-fit-chip"
                              : ""
                          }`}
                          onClick={() => setFitPreference(item.value)}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {aiSizeError && (
                    <p className="ai-size-error">{aiSizeError}</p>
                  )}

                  <button
                    type="submit"
                    className="ai-size-submit-btn"
                    disabled={aiSizeLoading}
                  >
                    <IoSparkles size={16} />
                    {aiSizeLoading
                      ? "AI আপনার size suggest করছে..."
                      : "Find My Size"}
                  </button>
                </form>
              )}

              {aiSizeResult && (
                <div className="ai-size-result-card">
                  <div className="ai-size-result-top">
                    <span>Recommended Size</span>
                    <strong>{aiSizeResult.recommendedSize || "-"}</strong>
                  </div>

                  {aiSizeResult.alternativeSize && (
                    <p className="ai-size-alt">
                      Alternative: <b>{aiSizeResult.alternativeSize}</b>
                    </p>
                  )}

                  {aiSizeResult.fitNote && (
                    <p className="ai-size-note">{aiSizeResult.fitNote}</p>
                  )}

                  {aiSizeResult.customerMessage && (
                    <div className="ai-size-message">
                      {aiSizeResult.customerMessage}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <FreeDeliveryCountdown
        endTime={offerInfo?.DiscountTime}
        campaign={offerInfo?.campaingInfo}
        isFreeDelivery={data.isFreeDelivery === true}
        freeDeliveryCampaignEnabled={offerInfo?.WebdVFreeCampaignEnabled === true}
      />

      {/* // Suppose API returns PQualityType in data.qualityType  (normal|good|premium|luxury) */}
      {data?.qualityType && (
        <ProductQualityViz
          PQualityType={data?.qualityType}
          style={{ marginTop: 12 }}
        />
      )}

      {/* commitment - servoces*/}
      <EGtakeCommitment />

      {/* product code number */}
      <div style={{ color: "gray", paddingTop: "10px" }}>
        Product code: {data?.productCodeNumber}
        <span style={{ paddingLeft: "10px" }}>|</span>
        <span className="cod-badge"> Cash on Delivery</span>
       
      </div>


       {/* Skin care info: only render for products that actually have this data */}
      {hasSkinCareInfo && (
        <div className="skin-care-info-card">
          <div className="skin-care-header">
            <span className="skin-care-header-icon" aria-hidden="true">
              <IoLeafOutline />
            </span>
            <div className="skin-care-header-copy">
              <h3 className="skin-care-info-title">Skin Care Information</h3>
              <p className="skin-care-subtitle">Know what works for your skin</p>
            </div>
            <span className="skin-care-details-badge">
              <IoCheckmarkCircle aria-hidden="true" /> Details
            </span>
          </div>

          <div className="skin-care-body">
            {!!skinCareInfo?.productType && (
              <div className="skin-care-product-type">
                <span className="skin-care-product-label">Product type</span>
                <p>{skinCareInfo.productType}</p>
              </div>
            )}

            {skinIngredients.length > 0 && (
              <section className="skin-care-section">
                <h4><IoFlaskOutline aria-hidden="true" /> Ingredients</h4>
                <p className="skin-care-ingredients">{skinIngredients.join(", ")}</p>
              </section>
            )}

            {skinTypes.length > 0 && (
              <section className="skin-care-section">
                <h4>Suitable Skin Types</h4>
                <div className="skin-care-chip-row">
                  {skinTypes.map((skinType) => (
                    <span className="skin-care-chip skin-care-chip--suitable" key={skinType}>
                      <IoWaterOutline aria-hidden="true" />
                      {formatSkinCareLabel(skinType)}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {targetConcerns.length > 0 && (
              <section className="skin-care-section">
                <h4>Targets &amp; Benefits</h4>
                <div className="skin-care-chip-row">
                  {targetConcerns.map((concern) => (
                    <span className="skin-care-chip" key={concern}>
                      {formatSkinCareLabel(concern)}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {avoidFor.length > 0 && (
              <div className="skin-care-caution">
                <IoAlertCircleOutline aria-hidden="true" />
                <div>
                  <strong>Use with care</strong>
                  <p>Avoid for: {avoidFor.map(formatSkinCareLabel).join(", ")}</p>
                </div>
              </div>
            )}

            <div className="skin-care-facts">
              {!!skinCareInfo?.usageTime && (
                <div className="skin-care-fact">
                  <IoSunnyOutline className="skin-care-fact-icon skin-care-fact-icon--usage" aria-hidden="true" />
                  <span>Usage</span><strong>{skinCareInfo.usageTime}</strong>
                </div>
              )}
              {!!skinCareInfo?.texture && (
                <div className="skin-care-fact skin-care-fact--texture">
                  <IoSparklesOutline className="skin-care-fact-icon skin-care-fact-icon--texture" aria-hidden="true" />
                  <span>Texture</span><strong>{skinCareInfo.texture}</strong>
                </div>
              )}
              <div className="skin-care-fact">
                <IoShieldCheckmarkOutline className="skin-care-fact-icon skin-care-fact-icon--shield" aria-hidden="true" />
                <span>Non-Comedogenic</span>
                <strong>{skinCareInfo?.isNonComedogenic ? "Yes" : "No"}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ Product Description (RN-like preview) */}
      <div className="review-preview">
        <div className="review-preview-header">
          <h3 className="review-title" style={{ margin: 0 }}>
            Product Details
          </h3>
        </div>

        {!!productDescriptionText && (
          <div style={{ position: "relative" }}>
            {/* 10-line preview style (web) */}
            <div
              ref={descBoxRef}
              className="product-description-preview"
            >
              {productDescriptionText}
            </div>

            {/* Soft fade at bottom only if truncated */}
            {isTruncated && (
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 40,
                  background:
                    "linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,1))",
                }}
              />
            )}
          </div>
        )}

        {/* More specification => opens modal */}
        <button
          type="button"
          onClick={() =>
            openCommitmentModal("Product Details", productDescriptionText)
          }
          style={{
            marginTop: 10,
            background: "transparent",
            border: "none",
            padding: 0,
            color: "green",
            fontWeight: 600,
          }}
        >
          More specification ›
        </button>
      </div>

      {!!data?.describedImgUrl?.trim?.() && (
        <div className="product-description-image-wrap">
          <img
            className="product-description-image"
            src={ensureHttps(data.describedImgUrl.trim())}
            alt={`${data.productName || "Product"} details`}
            loading="lazy"
          />
        </div>
      )}

      {/* Add to cart & cart button */}
      {/* <div className="addbar"> 
        <div className="p-cart-icon-container">
          <Link to={"/cart"} className="p-footer-icon">
            <FaCartArrowDown />
            <span className="p-cart-count-badge">{cartCountProduct}</span>
          </Link>
        </div>

         <div className="p-chat-name-btn">
           <CustomerChat productName={updateProductName || data.productName} />
        </div>
        
        <div className="p-add-name-btn">
          <button
            className="add-to-cart-fixed"
            disabled={buttonState.disabled}
            onClick={addToCartHandle}
          >
            {buttonState.label}
          </button>
        </div>
      </div> */}

     <div className="addbar">
  {/* <button
    type="button"
    className="add-to-cart-fixed order-now-button"
    disabled={!data._id || buttonState.disabled || isOrdering}
    aria-busy={isOrdering}
    onClick={handleOrderNow}
  >
    <span role="status">
      {isOrdering ? "লগইন হচ্ছে…" : "Order Now"}
    </span>
  </button> */}
  <button
  type="button"
  className="add-to-cart-fixed order-now-button"
  disabled={!data._id || buttonState.disabled}
  onClick={handleOrderNow}
>
  <span>Order Now</span>
</button>

  <button
    type="button"
    className="add-to-cart-fixed"
    disabled={!data._id || buttonState.disabled }
    onClick={addToCartHandle}
  >
    {buttonState.label}
  </button>
</div>

      <ActionFeedbackModal
        isOpen={cartModal.isOpen}
        title={cartModal.title}
        message={cartModal.message}
        highlightMessage={cartModal.highlightMessage}
        tone={cartModal.tone}
        showCartLink={cartModal.showCartLink}
        onClose={() =>
          setCartModal((previous) => ({ ...previous, isOpen: false }))
        }
      />

        <GuidedCoachmark
        enabled={hasScrolledForCoach && !loading}
        message="একাধিক পণ্য কিনতে ‘Add to Cart’ বাটনে চাপ দিয়ে কার্টে যোগ করুন।"
        bottom={88}
        right={8}
        width={270}
        targetRight={0}
      />

       {/* Product video is optional; products without a URL keep the existing layout. */}
      {!!data?.productVideo?.url?.trim?.() && (
        <section className="product-video-card" aria-labelledby="product-video-title">
          <div className="product-video-card__header">
            <h3 id="product-video-title" className="product-video-card__title">
              Product Video
            </h3>
          </div>
          <div className="product-video-card__player-wrap">
            <video
              className="product-video-card__player"
              src={ensureHttps(data.productVideo.url.trim())}
              poster={
                data.productVideo.thumbnail
                  ? ensureHttps(data.productVideo.thumbnail)
                  : undefined
              }
              autoPlay={Boolean(data.productVideo.autoplay)}
              muted={data.productVideo.muted !== false}
              controls
              playsInline
              preload="metadata"
            >
              Your browser does not support the video tag.
            </video>
          </div>
        </section>
      )}

      {/* ✅ Reviews area */}
      {(reviews.length >= 1) &&
      <div className="review-preview">
        <div className="review-preview-header">
          <h3 className="review-title">Customer Reviews</h3>
        </div>

        {/* No review state */}
        {(!reviews || reviews.length === 0) && (
          <p style={{ color: "#666" }}>No reviews yet.</p>
        )}

        {/* show Top 3 reviews */}
        {previewReviews.map((rv) => (
          <div key={rv._id} className="review-item">
            <div style={{ flex: 1 }}>
              <div className="review-user">{rv.userName || "User"}</div>
              <Stars value={rv.rating} />

              {rv.comment ? (
                <div className="review-text">{rv.comment}</div>
              ) : null}

              {/* thumbs (click => open modal) */}
              {Array.isArray(rv.images) && rv.images.length > 0 && (
                <div className="review-thumbs">
                  {rv.images.slice(0, 5).map((u, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="thumb-box"
                      onClick={() =>
                        openViewer(rv.images, idx, "Review photos")
                      }
                      style={{
                        padding: 0,
                        border: "none",
                        background: "transparent",
                      }}
                    >
                      <img
                        src={ensureHttps(u)}
                        alt="review"
                        className="thumb-img"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {/* View all reviews */}
        {/* {Array.isArray(reviews) && reviews.length > 0 ? (
          <button
            type="button"
            className="view-more-reviews"
            onClick={() => {
              window.location.href = `/reviews/${data?._id}`;
            }}
          >
            💬 View more reviews ({reviews.length})
          </button>
        ) : null} */}
      </div>
      }
      

      {/* ✅ Image viewer modal (web) */}
      <FullscreenImageModal
        visible={showImageViewer}
        onClose={() => setShowImageViewer(false)}
        images={viewerImages}
        initialIndex={viewerIndex}
        title={data?.productName || "Photos"}
      />

      {/* Recommended */}
      <div className="reco-title">Recommended</div>
      <div className="product-details-page-reco-grid">
        {showRelatedProduct.length > 0 &&
          showRelatedProduct.map((product, idx) => (
            <UserProductCart productData={product} key={idx} />
          ))}
      </div>

       {orderedTrendingProducts.length > 0 && (
        <section aria-label="Trending products">
          <h2 className="reco-title">Trending Products</h2>
          <div className="product-details-page-reco-grid">
            {orderedTrendingProducts.map((product) => (
              <UserProductCart productData={product} key={product.cardKey} />
            ))}
          </div>
        </section>
      )}
      
      {/* ✅ Modal (web) */}
       {modalVisible && (
        <div
          className="product-spec-modal-overlay"
          onClick={closeCommitmentModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-spec-modal-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
             className="product-spec-modal"
          >
            <div className="product-spec-modal-header">
              <div>
                {/* <p className="product-spec-modal-eyebrow">Premium Details</p> */}
                <h2
                  id="product-spec-modal-title"
                  className="product-spec-modal-title"
                >
                  {selectedCommitment.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeCommitmentModal}
                className="product-spec-modal-close"
                aria-label="Close product details"
              >
                ✕
              </button>
            </div>

            <div className="product-spec-modal-body">
              <div className="product-spec-modal-copy">
                {selectedCommitment.detail}
              </div>
            </div>

            <button
              type="button"
              onClick={closeCommitmentModal}
              className="product-spec-modal-footer-btn"
            >
              Close
            </button>
          </div>
        </div>
      )} 
       {/* apps logo */}
      {/* <a
        href={PLAY_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="pyzara-floating-logo"
        aria-label="Open Pyzara app on Google Play"
      >
        <img
          src="/PyzaraWebIcone.png"
          alt="Pyzara App"
          className="pyzara-floating-logo-img"
        />

        <span className="pyzara-floating-dot"></span>
      </a> */}

      {messengerUrl && (
        <a
          href={messengerUrl.toString()}
          className="product-floating-messenger"
          aria-label="Messenger-এ যোগাযোগ করুন"
        >
          <FaFacebookMessenger aria-hidden="true" />
        </a>
      )}

      {/* cart icone */}
      <Link
        to="/cart"
        className="product-floating-cart"
        aria-label={`কার্ট দেখুন, ${cartCountProduct}টি পণ্য`}
      >
        <FaCartArrowDown aria-hidden="true" />
        <span className="product-floating-cart-count" role="status">
          {cartCountProduct}
        </span>
      </Link>

    </div>
  );
};

export default ProductDetailsPage;
